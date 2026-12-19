// Learn mode: walks through every line of an opening. Before each of your moves it asks you to
// think about the idea; then it shows the move and the explanation.
import { h, button, fill, sideName, other, lastMoveOf } from '../ui.js';
import { state, courseById } from '../store.js';
import { leafPaths, pathText, moveLabel, turnOf } from '../pgn.js';
import { resolveMove } from '../board.js';

export default {
  tab: 'openings',
  board: true,
  mount({ board, el, nav, params }) {
    const course = courseById(params.courseId) || state.courses[0];
    const lines = leafPaths(course.tree);
    const me = course.color;
    let li = Math.min(params.line || 0, lines.length - 1);
    let k = 0;          // index in the line of the next move to show
    let oppNote = null; // the opponent move just played, shown above the prompt
    let hint = '';

    const nodeBefore = () => (k > 0 ? lines[li][k - 1] : course.tree);

    function branchStart(i) {
      if (i === 0) return 0;
      const a = lines[i - 1], b = lines[i];
      let n = 0;
      while (n < a.length && n < b.length && a[n] === b[n]) n++;
      return n;
    }

    function startLine(i) {
      li = i;
      k = branchStart(i);
      oppNote = null;
      hint = k > 0 ? 'Same as the last line up to here. Now the other side tries something different.' : '';
      step();
    }

    function header() {
      return h('div.card',
        h('div.row.spread',
          h('div', h('h2', course.name), h('div.muted.small', `Line ${li + 1} of ${lines.length} · you play ${sideName(me)}`)),
          h('div.row',
            button('‹', () => startLine((li - 1 + lines.length) % lines.length), 'small'),
            button('›', () => startLine((li + 1) % lines.length), 'small')),
        ),
        h('div.moves-so-far', { style: 'margin-top:8px' }, pathText(nodeBefore()) || 'Starting position'),
      );
    }

    // Plays the opponent's move if it is their turn, then shows the prompt for your move.
    function step() {
      const line = lines[li];
      let next = line[k];
      if (next && turnOf(nodeBefore().fen) !== me) {
        oppNote = next;
        k++;
        next = line[k];
      }
      const pos = nodeBefore();
      if (!next) { showEnd(); return; }
      board.show(pos.fen, { orientation: me, movable: me, lastMove: lastMoveOf(pos) });
      const msg = h('p.status');
      board.onMove = (from, to) => {
        const mv = resolveMove(pos.fen, from, to, next.uci[4]);
        if (mv && mv.uci === next.uci) { reveal(); return; }
        board.show(pos.fen, { orientation: me, movable: me, lastMove: lastMoveOf(pos) });
        const alt = mv && pos.children.find(c => c.uci === mv.uci);
        msg.className = 'status ' + (alt ? 'warn' : 'bad');
        msg.textContent = alt
          ? `${mv.san} is also in your file, in a different line. This line uses another move.`
          : 'That is not the move here. Look for checks, captures and threats, then try again or tap Show the move.';
      };
      fill(el, 
        header(),
        h('div.card',
          hint ? h('p.muted.small', hint) : null,
          oppNote ? h('p', h('strong', `${sideName(other(me))} played ${moveLabel(oppNote)}. `), oppNote.comment || '') : null,
          h('h3', 'Your move'),
          h('p.note', 'Before you look: what would you play, and what would it threaten?'),
          msg,
          h('div.row', button('Show the move', reveal, 'primary')),
        ),
      );
      hint = '';
    }

    function reveal() {
      const line = lines[li];
      const node = line[k];
      board.onMove = null;
      board.show(node.fen, { orientation: me, movable: null, lastMove: lastMoveOf(node) });
      k++;
      oppNote = null;
      const more = k < line.length;
      fill(el, 
        header(),
        h('div.card',
          h('div.move-big', moveLabel(node)),
          h('p.note', { style: 'margin-top:8px' }, node.comment || 'No note for this move yet.'),
          h('div.row', more ? button('Next', step, 'primary') : button('Finish line', showEnd, 'primary')),
        ),
      );
    }

    function showEnd() {
      const line = lines[li];
      const last = line[line.length - 1];
      board.onMove = null;
      board.show(last.fen, { orientation: me, movable: null, lastMove: lastMoveOf(last) });
      const isLastLine = li === lines.length - 1;
      fill(el, 
        header(),
        h('div.card',
          h('h3', 'End of this line'),
          oppNote ? h('p', h('strong', `${sideName(other(me))} played ${moveLabel(oppNote)}. `), oppNote.comment || '') : null,
          h('p.muted', last.san.endsWith('#') ? 'It ends in checkmate.' : 'The file stops here, but the game goes on. Try playing it out to see if you can win from this position.'),
          h('div.row',
            isLastLine ? button('Start drilling', () => nav('drill', { courseId: course.id }), 'primary')
              : button('Next line', () => startLine(li + 1), 'primary'),
            last.san.endsWith('#') ? null : button('Play it out', () => nav('play', {
              fen: last.fen, userColor: me, title: `${course.name}: play on`,
              back: { name: 'learn', params: { courseId: course.id, line: li } },
            })),
            isLastLine ? button('Back to first line', () => startLine(0)) : null,
          ),
        ),
      );
    }

    startLine(li);
    return () => { board.onMove = null; };
  },
};
