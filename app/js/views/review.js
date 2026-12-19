// Mistake deck review: positions from your own games where you went wrong. Find a better move.
import { h, button, fill, sideName } from '../ui.js';
import { state, isDue, isNew, grade, bump } from '../store.js';
import { engine } from '../engine.js';
import { resolveMove, applyUci } from '../board.js';
import { goNext, seenMistakes } from '../guide.js';

const ACCEPT_LOSS = 70; // a move within this many centipawns of the best one also counts
const SESSION = 10;

export default {
  tab: 'games',
  board: true,
  mount({ board, el, nav, params }) {
    const guided = !!params.guided;
    const queue = state.mistakes.filter(m => isDue('mk:' + m.id) && !(guided && seenMistakes.has(m.id)))
      .sort((a, b) => (isNew('mk:' + b.id) - isNew('mk:' + a.id)) || b.drop - a.drop).slice(0, guided ? 1 : SESSION);
    let i = 0, card, missed, checking = false, dead = false, right = 0;

    function intro() {
      const pawns = Math.round(card.drop / 100);
      const cost = card.drop >= 900 ? 'and it lost the game or a won position' : `and it cost about ${pawns} pawn${pawns === 1 ? '' : 's'} of advantage`;
      return h('div.card',
        h('div.row.spread', h('h2', 'From your games'), h('span.tag', `${i + 1} of ${queue.length}`)),
        h('p', `Against ${card.opponent}, move ${card.moveNo}. You were ${sideName(card.color)} and played `, h('strong', card.playedSan), `, ${cost}.`),
        h('a.small', { href: card.url, target: '_blank', rel: 'noopener' }, 'Open the game'),
      );
    }

    function panel(text, cls, buttons) {
      fill(el, intro(), h('div.card', h('p.status' + (cls ? '.' + cls : ''), text), h('div.row', buttons || null)));
    }

    const nextButton = () => (guided ? button('Next', () => goNext(nav), 'primary')
      : button(i + 1 < queue.length ? 'Next' : 'Finish', () => { i++; show(); }, 'primary'));

    function show() {
      if (i >= queue.length) { if (guided) goNext(nav); else end(); return; }
      card = queue[i];
      missed = false; checking = false;
      board.show(card.fen, { orientation: card.color, movable: card.color });
      panel('Find a better move.', '', [button('Show the answer', reveal)]);
      board.onMove = onMove;
    }

    async function onMove(from, to) {
      if (checking) return;
      const mv = resolveMove(card.fen, from, to, card.best[4]);
      if (!mv) { board.show(card.fen, { orientation: card.color, movable: card.color }); return; }
      if (mv.uci === card.best) { success(mv); return; }
      if (mv.uci === card.played) { fail('That is the move you played in the game. Look for something else.'); return; }
      checking = true;
      board.show(mv.fen, { orientation: card.color, movable: null, lastMove: [from, to] });
      panel('Checking your move…', '');
      try {
        const r = await engine.analyse(mv.fen, { depth: 12 });
        if (dead) return;
        checking = false;
        const mine = -r.cp;
        if (Math.min(card.bestCp, 1000) - Math.min(mine, 1000) <= ACCEPT_LOSS) success(mv, true);
        else fail(`${mv.san} is not good enough here. Try again.`);
      } catch (e) {
        checking = false;
        fail('Could not check that move. The engine suggests something else; try again or show the answer.');
      }
    }

    function fail(text) {
      missed = true;
      board.show(card.fen, { orientation: card.color, movable: card.color });
      panel(text, 'bad', [button('Show the answer', reveal)]);
      board.onMove = onMove;
    }

    function done(ok) {
      grade('mk:' + card.id, ok);
      seenMistakes.add(card.id);
      bump('mistakes');
      if (ok) right++;
      board.onMove = null;
    }

    function success(mv, alternative) {
      done(!missed);
      board.show(mv.fen, { orientation: card.color, movable: null, lastMove: [mv.from, mv.to] });
      panel(alternative ? `${mv.san} is a good move too. The engine's first choice was ${card.bestSan}.` : `Yes, ${mv.san}.`,
        missed ? 'warn' : 'good', [nextButton()]);
    }

    function reveal() {
      done(false);
      const mv = applyUci(card.fen, card.best);
      board.show(card.fen, { orientation: card.color, movable: null });
      board.arrow(mv.from, mv.to);
      panel(`The engine's move is ${card.bestSan}. This position will come back.`, 'warn',
        [nextButton()]);
    }

    function end() {
      board.onMove = null;
      fill(el, h('div.card',
        h('h2', queue.length ? 'Review finished' : 'Nothing due'),
        h('p', queue.length ? `${right} of ${queue.length} solved first time. The ones you missed come back today or tomorrow; the rest come back later.` : 'No positions are due right now. Import more games or come back tomorrow.'),
        h('div.row', button('Back to today', () => nav('today'), 'primary'), button('My games', () => nav('games'))),
      ));
    }

    show();
    return () => { dead = true; board.onMove = null; };
  },
};
