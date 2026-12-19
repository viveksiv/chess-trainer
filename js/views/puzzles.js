// Tactics puzzles from the Lichess puzzle database (bundled sample, works offline).
// Puzzles are picked near your puzzle rating; failed ones come back on later days.
import { Chess } from '../../vendor/chess.js';
import { h, button, fill, sideName, other } from '../ui.js';
import { state, save, grade, isDue, today, bump } from '../store.js';
import { resolveMove, applyUci } from '../board.js';
import { goNext } from '../guide.js';

export const THEME_NAMES = {
  auto: 'Auto (aims at your weak spots)',
  mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', hangingPiece: 'Hanging piece', fork: 'Fork', pin: 'Pin', skewer: 'Skewer',
  discoveredAttack: 'Discovered attack', backRankMate: 'Back-rank mate', sacrifice: 'Sacrifice', kingsideAttack: 'Kingside attack',
  deflection: 'Deflection', trappedPiece: 'Trapped piece', doubleCheck: 'Double check', endgame: 'Endgame',
  twoKnights: 'From the Two Knights opening',
};

let cache = null;
async function loadPuzzles() {
  if (!cache) {
    const res = await fetch('data/puzzles.json');
    if (!res.ok) throw new Error('Could not load the puzzle file.');
    cache = (await res.json()).map(p => ({ id: p[0], fen: p[1], moves: p[2].split(' '), rating: p[3], themes: p[4] ? p[4].split(' ') : [] }));
  }
  return cache;
}

// The theme you fail most often (needs a few attempts before it counts).
function weakestTheme() {
  let worst = null, worstRate = 0.7;
  for (const [t, s] of Object.entries(state.puzzle.themes)) {
    if (s.n >= 4 && s.ok / s.n < worstRate) { worstRate = s.ok / s.n; worst = t; }
  }
  return worst;
}

export default {
  tab: 'puzzles',
  board: true,
  mount({ board, el, nav, params }) {
    const nextButton = () => (params.guided ? button('Next', () => goNext(nav), 'primary') : button('Next puzzle', next, 'primary'));
    let all = [], pz = null, fen, idx, failed, finished, me, timer, lastId = null, dead = false;
    let theme = params.theme || state.puzzle.theme || 'auto';

    function pick() {
      const dueAgain = all.filter(p => p.id !== lastId && state.srs['pz:' + p.id] && isDue('pz:' + p.id));
      if (dueAgain.length) return dueAgain[Math.floor(Math.random() * dueAgain.length)];
      let want = theme;
      if (theme === 'auto') {
        // Half the time aim at the weakest theme; sometimes use positions from the opening being learned.
        const roll = Math.random();
        want = roll < 0.5 ? weakestTheme() : roll < 0.7 && state.courses.some(c => c.id === 'traxler') ? 'twoKnights' : null;
      }
      const fresh = p => !state.puzzle.solved[p.id] && !state.srs['pz:' + p.id] && p.id !== lastId;
      let pool = all.filter(p => fresh(p) && (!want || p.themes.includes(want)));
      if (!pool.length) pool = all.filter(p => p.id !== lastId && (!want || theme === 'auto' || p.themes.includes(want)));
      if (!pool.length) pool = all;
      const r = state.puzzle.rating;
      pool.sort((a, b) => Math.abs(a.rating - r) - Math.abs(b.rating - r));
      const top = pool.slice(0, 10);
      return top[Math.floor(Math.random() * top.length)];
    }

    function themeSelect() {
      return h('select', { onchange: e => { theme = e.target.value; state.puzzle.theme = theme; save(); next(); } },
        Object.entries(THEME_NAMES).map(([k, v]) => h('option', { value: k, selected: k === theme }, v)));
    }

    function panel(statusText, cls, buttons) {
      fill(el, 
        h('div.card',
          h('div.row.spread', h('h2', 'Puzzles'), h('span.tag', `Your rating: ${Math.round(state.puzzle.rating)}`)),
          h('label.field', { style: 'margin:10px 0 0' }, h('span', 'Theme'), themeSelect()),
        ),
        h('div.card',
          h('h3', pz ? `${sideName(me)} to move` : ''),
          h('p.status' + (cls ? '.' + cls : ''), statusText),
          h('div.row', buttons || null),
          finished && pz ? h('p.muted.small', { style: 'margin-top:10px' },
            `Puzzle rating ${pz.rating}. `,
            h('a', { href: 'https://lichess.org/training/' + pz.id, target: '_blank', rel: 'noopener' }, 'Open on Lichess')) : null,
        ),
      );
    }

    function next() {
      clearTimeout(timer);
      pz = pick();
      lastId = pz.id;
      failed = false; finished = false; idx = 0;
      fen = pz.fen;
      me = other(new Chess(fen).turn());
      board.onMove = null;
      board.show(fen, { orientation: me, movable: null });
      panel('Watch the opponent\'s move…', '');
      timer = setTimeout(() => {
        const mv = applyUci(fen, pz.moves[0]);
        fen = mv.fen; idx = 1;
        board.show(fen, { orientation: me, movable: me, lastMove: [mv.from, mv.to] });
        panel('Find the best move.', '', [button('Show solution', showSolution)]);
        board.onMove = onMove;
      }, 600);
    }

    function record(ok) {
      // Rating and theme stats change once per puzzle, on the first outcome.
      const r = state.puzzle.rating;
      const expected = 1 / (1 + Math.pow(10, (pz.rating - r) / 400));
      state.puzzle.rating = Math.max(400, r + 32 * ((ok ? 1 : 0) - expected));
      for (const t of pz.themes) {
        const s = state.puzzle.themes[t] || (state.puzzle.themes[t] = { n: 0, ok: 0 });
        s.n++; if (ok) s.ok++;
      }
      if (ok) {
        if (state.srs['pz:' + pz.id]) grade('pz:' + pz.id, true); else state.puzzle.solved[pz.id] = today();
      } else {
        grade('pz:' + pz.id, false);
        state.srs['pz:' + pz.id].due = today() + 1; // see it again tomorrow, not straight away
      }
      bump('puzzles');
      save();
    }

    function onMove(from, to) {
      const expected = pz.moves[idx];
      const mv = resolveMove(fen, from, to, expected[4]);
      const isMate = mv && new Chess(mv.fen).isCheckmate();
      if (!mv || (mv.uci !== expected && !isMate)) {
        if (!failed) { failed = true; record(false); }
        board.show(fen, { orientation: me, movable: me });
        panel('Not the best move. Try again, or look at the solution.', 'bad', [button('Show solution', showSolution)]);
        board.onMove = onMove;
        return;
      }
      fen = mv.fen; idx++;
      if (idx >= pz.moves.length || isMate) { complete([from, to]); return; }
      board.onMove = null;
      board.show(fen, { orientation: me, movable: null, lastMove: [from, to] });
      panel('Right. Keep going.', 'good');
      timer = setTimeout(() => {
        const reply = applyUci(fen, pz.moves[idx]);
        fen = reply.fen; idx++;
        board.show(fen, { orientation: me, movable: me, lastMove: [reply.from, reply.to] });
        panel('Right. Now find the next move.', 'good', [button('Show solution', showSolution)]);
        board.onMove = onMove;
      }, 450);
    }

    function complete(lastMove) {
      finished = true;
      board.onMove = null;
      if (!failed) record(true);
      board.show(fen, { orientation: me, movable: null, lastMove });
      panel(failed ? 'Solved after a miss. It will come back tomorrow.' : 'Solved.', failed ? 'warn' : 'good', [nextButton()]);
    }

    function showSolution() {
      clearTimeout(timer);
      if (!failed) { failed = true; record(false); }
      finished = true;
      board.onMove = null;
      const stepThrough = () => {
        if (dead || idx >= pz.moves.length) return;
        const mv = applyUci(fen, pz.moves[idx]);
        fen = mv.fen; idx++;
        board.show(fen, { orientation: me, movable: null, lastMove: [mv.from, mv.to] });
        timer = setTimeout(stepThrough, 900);
      };
      const sans = [];
      let f = fen;
      for (let i = idx; i < pz.moves.length; i++) { const m = applyUci(f, pz.moves[i]); sans.push(m.san); f = m.fen; }
      panel('Solution: ' + sans.join(' '), 'warn', [nextButton()]);
      stepThrough();
    }

    panel('Loading puzzles…', '');
    loadPuzzles().then(list => { if (dead) return; all = list; next(); })
      .catch(e => { if (!dead) panel(e.message, 'bad'); });

    return () => { dead = true; clearTimeout(timer); board.onMove = null; };
  },
};
