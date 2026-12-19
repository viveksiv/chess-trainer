// My games: import recent games, build the mistake deck, show where games go wrong,
// and check each game against the opening files.
import { h, button, fill, toast, sideName } from '../ui.js';
import { state, save, saveNow, isDue, grade, courseById } from '../store.js';
import { fetchGames, analyseGame, findDeviation, colorOf } from '../gamelib.js';
import { engine } from '../engine.js';
import { addMove, link } from '../pgn.js';
import { applyUci } from '../board.js';

const MAX_DECK = 300;

function nodeById(course, id) {
  let node = course.tree;
  for (const i of id.split('.').slice(1)) node = node.children[+i];
  return node;
}

export default {
  tab: 'games',
  board: false,
  mount({ el, nav }) {
    let busy = false, dead = false;
    const progress = h('p.muted.small');

    async function importGames(siteSel, nameInput, btn) {
      const username = nameInput.value.trim();
      if (!username) { progress.textContent = 'Type your username first.'; return; }
      state.settings.username = username;
      state.settings.site = siteSel.value;
      save();
      busy = true; btn.disabled = true;
      try {
        progress.textContent = 'Fetching your games…';
        const games = await fetchGames(state.settings.site, username, state.settings.gamesPerFetch);
        const fresh = games.filter(g => !state.games[g.id]);
        if (!games.length) { progress.textContent = 'No standard games found for this account.'; return; }
        if (!fresh.length) { progress.textContent = 'No new games since the last import.'; return; }
        progress.textContent = 'Loading the chess engine…';
        await engine.init();
        let added = 0;
        for (let n = 0; n < fresh.length; n++) {
          if (dead) return;
          const g = fresh[n];
          const me = colorOf(g, username);
          if (!me) continue;
          const res = await analyseGame(g, me, state.settings.analysisDepth, f => {
            progress.textContent = `Analysing game ${n + 1} of ${fresh.length}: ${Math.round(f * 100)}%`;
          });
          for (const m of res.mistakes) {
            if (!state.mistakes.find(x => x.id === m.id)) { state.mistakes.push(m); added++; }
          }
          const result = g.winner === null ? 'draw' : g.winner === me ? 'win' : 'loss';
          const dev = findDeviation(g, me, state.courses);
          if (dev && dev.by === 'you') grade(dev.courseId + ':' + dev.nodeId, false);
          state.games[g.id] = {
            id: g.id, url: g.url, white: g.white, black: g.black, me, result, lostOnTime: g.timeout && result === 'loss',
            date: g.date, blunders: res.count, opening: g.sans.slice(0, 40),
          };
        }
        if (state.mistakes.length > MAX_DECK) state.mistakes = state.mistakes.slice(-MAX_DECK);
        saveNow();
        toast(`Added ${added} position${added === 1 ? '' : 's'} to your mistake deck`);
        if (!dead) render();
      } catch (e) {
        console.error(e);
        progress.textContent = e.message || String(e);
      } finally {
        busy = false; btn.disabled = false;
      }
    }

    async function addToFile(game, dev, btn) {
      btn.disabled = true; btn.textContent = 'Adding…';
      try {
        const course = courseById(dev.courseId);
        const node = nodeById(course, dev.nodeId);
        const child = addMove(node, dev.played);
        const r = await engine.analyse(child.fen, { depth: 14 });
        let replySan = null;
        if (r.best) {
          replySan = applyUci(child.fen, r.best).san;
          const reply = addMove(child, replySan);
          if (!reply.comment) reply.comment = 'Engine suggestion, added from one of your games. Check why it works before you rely on it.';
        }
        link(course.tree);
        saveNow();
        toast(replySan ? `Added ${dev.played} with the reply ${replySan}` : `Added ${dev.played}`);
        render();
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Add to my file';
        toast(e.message || String(e));
      }
    }

    function report() {
      const games = Object.values(state.games);
      if (!games.length) return null;
      const phases = { opening: 0, middlegame: 0, endgame: 0 };
      for (const m of state.mistakes) phases[m.phase] = (phases[m.phase] || 0) + 1;
      const total = Math.max(1, phases.opening + phases.middlegame + phases.endgame);
      const losses = games.filter(g => g.result === 'loss').length;
      const timeLosses = games.filter(g => g.lostOnTime).length;
      const perGame = games.reduce((n, g) => n + g.blunders, 0) / games.length;
      const worst = Object.entries(phases).sort((a, b) => b[1] - a[1])[0];
      const advice = {
        opening: 'Most of your big mistakes come early. Drill your opening files and check each move for a simple threat before you play it.',
        middlegame: 'Most of your big mistakes come in the middlegame. Do more tactics puzzles, and before every move ask what your opponent is threatening.',
        endgame: 'Most of your big mistakes come in the endgame. Practise the endgame positions and the Endgame puzzle theme.',
      };
      return h('div.card',
        h('h2', 'Where your games go wrong'),
        h('p.muted.small', `${games.length} games analysed · ${perGame.toFixed(1)} big mistakes per game · ${losses} losses, ${timeLosses} of them on time`),
        Object.entries(phases).map(([name, n]) => h('div.phase-row',
          h('div', name[0].toUpperCase() + name.slice(1)),
          h('div.bar', h('div.bar-fill', { style: `width:${Math.round((n / total) * 100)}%` })),
          h('div.muted', String(n)))),
        state.mistakes.length >= 5 ? h('p', { style: 'margin-top:10px' }, advice[worst[0]]) : h('p.muted.small', { style: 'margin-top:10px' }, 'Import a few more games for a clearer picture.'),
        timeLosses >= 2 && timeLosses * 3 >= losses ? h('p', 'You also lose a lot of games on time. Try a slower time control.') : null,
      );
    }

    function openingCheck() {
      const games = Object.values(state.games).sort((a, b) => b.date - a.date).slice(0, 12);
      if (!games.length) return null;
      const rows = games.map(g => {
        const dev = findDeviation({ sans: g.opening }, g.me, state.courses);
        const opp = g.me === 'w' ? g.black : g.white;
        let text, action = null;
        if (!dev) text = `No opening file covers this game yet (you were ${sideName(g.me)}).`;
        else if (dev.by === 'opp') {
          text = `Move ${dev.moveNo}: your opponent played ${dev.played}, which is not in "${dev.courseName}".`;
          action = button('Add to my file', e => addToFile(g, dev, e.currentTarget), 'small');
        } else if (dev.by === 'you') text = `Move ${dev.moveNo}: you played ${dev.played}. Your file "${dev.courseName}" says ${dev.expected.join(' or ')}.`;
        else if (dev.by === 'end') text = `You followed "${dev.courseName}" to the end of a line.`;
        else text = `The game ended while still inside "${dev.courseName}".`;
        return h('div.list-item',
          h('div.grow',
            h('div', h('strong', `vs ${opp}`), ' ', h('span.tag' + (g.result === 'win' ? '.good' : ''), g.result), ' ',
              h('a.small', { href: g.url, target: '_blank', rel: 'noopener' }, 'open game')),
            h('div.small.muted', text)),
          action);
      });
      return h('div.card', h('h2', 'Opening check'), h('p.muted.small', 'Where each recent game left your opening files.'), rows);
    }

    function render() {
      const due = state.mistakes.filter(m => isDue('mk:' + m.id)).length;
      const site = h('select', null,
        h('option', { value: 'lichess', selected: state.settings.site === 'lichess' }, 'Lichess'),
        h('option', { value: 'chesscom', selected: state.settings.site === 'chesscom' }, 'Chess.com'));
      const name = h('input', { type: 'text', value: state.settings.username, placeholder: 'Your username', autocapitalize: 'off', autocomplete: 'off', spellcheck: false });
      const btn = button(`Fetch and analyse my last ${state.settings.gamesPerFetch} games`, () => { if (!busy) importGames(site, name, btn); }, 'primary');
      fill(el, 
        h('h1', 'My games'),
        h('p.muted', 'The app reads your recent games, finds the moves where you lost the most, and turns each one into a puzzle that keeps coming back until you get it right.'),
        h('div.card',
          h('div.row.spread', h('h2', 'Mistake deck'), h('div.row', h('span.tag', `${state.mistakes.length} positions`), due ? h('span.tag.due', `${due} due`) : null)),
          state.mistakes.length ? h('div.row', { style: 'margin-top:10px' }, button(due ? 'Review now' : 'Nothing due today', () => due && nav('review'), due ? 'primary' : ''))
            : h('p.muted.small', 'Empty so far. Import your games below.'),
        ),
        h('div.card',
          h('h2', 'Import games'),
          h('label.field', h('span', 'Site'), site),
          h('label.field', h('span', 'Username'), name),
          btn, progress,
          h('p.muted.small', { style: 'margin-top:8px' }, 'Analysis runs on this device and takes roughly 10 to 30 seconds per game. Only your username is sent, to the chess site, to get the games.'),
        ),
        report(),
        openingCheck(),
      );
    }

    render();
    return () => { dead = true; };
  },
};
