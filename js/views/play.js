// Play a position against the computer. Used to play on from the end of an opening line,
// and for endgame positions (where there is a goal: win it, or hold the draw).
import { Chess } from '../../vendor/chess.js';
import { h, button, fill, sideName, other } from '../ui.js';
import { state, save } from '../store.js';
import { engine, LEVELS, uciToMove } from '../engine.js';
import { resolveMove } from '../board.js';
import { goNext } from '../guide.js';

const HOLD_MOVES = 30;

export default {
  tab: 'openings',
  board: true,
  mount({ board, el, nav, params }) {
    const me = params.userColor || 'w';
    const goal = params.goal || null;
    let level = params.level || state.settings.level;
    let chess, over = false, thinking = false, dead = false, myMoves = 0, last = null, reported = false;

    function reset() {
      chess = new Chess(params.fen);
      over = false; thinking = false; myMoves = 0; last = null;
      draw('');
      if (chess.turn() !== me) engineMove();
    }

    function draw(resultText, resultClass) {
      board.show(chess.fen(), { orientation: me, movable: over || thinking ? null : me, lastMove: last });
      let status = thinking ? 'Computer is thinking…' : `Your move (${sideName(me)}).`;
      if (over) status = resultText;
      const goalText = goal === 'win' ? 'Goal: checkmate the computer.' : goal === 'draw' ? `Goal: do not lose. Hold for ${HOLD_MOVES} moves or reach a draw.` : null;
      const levelSel = h('select', { onchange: e => { level = +e.target.value; state.settings.level = level; save(); } },
        LEVELS.slice(1).map((L, i) => h('option', { value: i + 1, selected: i + 1 === level }, L.name)));
      fill(el, 
        h('div.card',
          h('h2', params.title || 'Play against the computer'),
          params.intro ? h('p', params.intro) : null,
          goalText ? h('p.muted.small', goalText) : null,
        ),
        h('div.card',
          h('p.status' + (over ? '.' + (resultClass || '') : ''), status),
          h('div.row',
            button('Restart', reset),
            over ? null : button('Take back', takeBack),
            params.guided && over ? button('Next', () => goNext(nav), 'primary') : null,
            params.back && !(params.guided && params.goal) ? button('Back', () => nav(params.back.name, params.back.params), over && !params.guided ? 'primary' : '') : null,
            params.guided && params.goal && !over ? button('Skip', () => goNext(nav)) : null,
          ),
        ),
        goal ? null : h('div.card', h('label.field', { style: 'margin:0' }, h('span', 'Computer strength'), levelSel)),
      );
    }

    function takeBack() {
      if (thinking || over) return;
      if (chess.history().length < 2) return;
      chess.undo(); chess.undo();
      myMoves = Math.max(0, myMoves - 1);
      last = null;
      draw('');
    }

    function finish(kind) {
      over = true; thinking = false;
      let text, cls, ok = null;
      if (kind === 'win') { text = 'Checkmate. You won.'; cls = 'good'; ok = true; }
      else if (kind === 'loss') { text = 'Checkmate. The computer won.'; cls = 'bad'; ok = false; }
      else if (kind === 'held') { text = `You held the position for ${HOLD_MOVES} moves. Well defended.`; cls = 'good'; ok = true; }
      else {
        const why = chess.isStalemate() ? 'stalemate' : chess.isInsufficientMaterial() ? 'not enough pieces left to mate'
          : chess.isThreefoldRepetition() ? 'the same position three times' : 'the 50-move rule';
        text = `Draw (${why}).`;
        if (goal === 'win') { cls = 'bad'; ok = false; text += ' This position should be won, so try again.'; }
        else if (goal === 'draw') { cls = 'good'; ok = true; text += ' That was the goal.'; }
        else cls = 'warn';
      }
      draw(text, cls);
      if (goal && params.onResult && !reported) { reported = true; params.onResult(ok); }
    }

    // Returns true if the game is over.
    function checkEnd() {
      if (chess.isCheckmate()) { finish(chess.turn() === me ? 'loss' : 'win'); return true; }
      if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) { finish('draw'); return true; }
      if (goal === 'draw' && myMoves >= HOLD_MOVES && chess.turn() === me) { finish('held'); return true; }
      return false;
    }

    async function engineMove() {
      thinking = true;
      draw('');
      const fen = chess.fen();
      let uci;
      try {
        uci = await engine.play(fen, goal ? 8 : level);
      } catch (e) {
        if (dead) return;
        thinking = false; over = true;
        draw('The chess engine could not be loaded: ' + (e.message || e), 'bad');
        return;
      }
      if (dead || chess.fen() !== fen) return;
      thinking = false;
      if (!uci) { checkEnd(); return; }
      const m = uciToMove(uci);
      chess.move(m);
      last = [m.from, m.to];
      if (!checkEnd()) draw('');
    }

    board.onMove = (from, to) => {
      if (over || thinking) return;
      const mv = resolveMove(chess.fen(), from, to);
      if (!mv) { draw(''); return; }
      chess.move({ from, to, promotion: mv.uci[4] });
      last = [from, to];
      myMoves++;
      if (!checkEnd()) engineMove();
    };

    reset();
    return () => { dead = true; board.onMove = null; };
  },
};
