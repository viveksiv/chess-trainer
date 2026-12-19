// Drill mode: you play your side from memory, the app plays the other side's moves from the file.
// Lines with new or due moves are chosen first; moves you miss come back sooner.
import { h, button, fill, sideName, lastMoveOf } from '../ui.js';
import { state, courseById, isDue, isNew, grade, bump } from '../store.js';
import { leafPaths, pathText, moveLabel, turnOf } from '../pgn.js';
import { resolveMove } from '../board.js';

export default {
  tab: 'openings',
  board: true,
  mount({ board, el, nav, params }) {
    const course = courseById(params.courseId) || state.courses[0];
    const me = course.color;
    const lines = leafPaths(course.tree);
    const cardId = node => course.id + ':' + node.id;
    let line, k, wrong, tries, timer, lastLine = null, done = 0;

    const before = () => (k > 0 ? line[k - 1] : course.tree);
    // The positions in a line where it is my turn to move.
    const myNodes = l => l.map((_, i) => (i === 0 ? course.tree : l[i - 1])).filter(n => turnOf(n.fen) === me);

    function pickLine() {
      let best = null, bestScore = -1;
      for (const l of lines) {
        let score = Math.random() * 0.5;
        for (const n of myNodes(l)) {
          const id = cardId(n);
          if (isNew(id)) score += 3; else if (isDue(id)) score += 2;
        }
        if (l === lastLine) score -= 2;
        if (score > bestScore) { bestScore = score; best = l; }
      }
      return best;
    }

    function dueCount() {
      const ids = new Set();
      for (const l of lines) for (const n of myNodes(l)) if (isDue(cardId(n))) ids.add(cardId(n));
      return ids.size;
    }

    function start() {
      line = pickLine();
      lastLine = line;
      k = 0;
      wrong = new Set();
      step();
    }

    function panel(statusText, statusClass, extra) {
      fill(el, 
        h('div.card',
          h('div.row.spread',
            h('div', h('h2', 'Drill: ' + course.name), h('div.muted.small', `You play ${sideName(me)} · ${dueCount()} moves due · ${done} lines done this session`)),
            button('Learn mode', () => nav('learn', { courseId: course.id }), 'small'),
          ),
          h('div.moves-so-far', { style: 'margin-top:8px' }, pathText(before()) || 'Starting position'),
        ),
        h('div.card', h('p.status' + (statusClass ? '.' + statusClass : ''), statusText), extra || null),
      );
    }

    function step() {
      clearTimeout(timer);
      const pos = before();
      const next = line[k];
      if (!next) { finish(); return; }
      if (turnOf(pos.fen) !== me) {
        board.onMove = null;
        board.show(pos.fen, { orientation: me, movable: null, lastMove: lastMoveOf(pos) });
        panel('…', '');
        timer = setTimeout(() => { k++; step(); }, k === 0 ? 350 : 500);
        return;
      }
      tries = 0;
      board.show(pos.fen, { orientation: me, movable: me, lastMove: lastMoveOf(pos) });
      panel('Your move.', '');
      board.onMove = (from, to) => onMove(from, to);
    }

    function onMove(from, to) {
      const pos = before();
      const next = line[k];
      const mv = resolveMove(pos.fen, from, to, next.uci[4]);
      if (mv && mv.uci === next.uci) {
        board.show(next.fen, { orientation: me, movable: null, lastMove: lastMoveOf(next) });
        k++;
        timer = setTimeout(step, 250);
        return;
      }
      const alt = mv && pos.children.find(c => c.uci === mv.uci);
      if (alt) {
        // Another move from the file: carry on down that line instead.
        const through = lines.filter(l => l.includes(alt));
        line = through[Math.floor(Math.random() * through.length)];
        k = alt.ply;
        board.show(alt.fen, { orientation: me, movable: null, lastMove: lastMoveOf(alt) });
        timer = setTimeout(step, 250);
        return;
      }
      tries++;
      wrong.add(cardId(pos));
      board.show(pos.fen, { orientation: me, movable: me, lastMove: lastMoveOf(pos) });
      if (tries >= 2) {
        board.arrow(next.uci.slice(0, 2), next.uci.slice(2, 4));
        panel(`The move is ${moveLabel(next)}. Play it to continue.`, 'warn', next.comment ? h('p', next.comment) : null);
      } else {
        panel('Not the move from your file. Try once more.', 'bad');
      }
      board.onMove = (f, t) => onMove(f, t);
    }

    function finish() {
      board.onMove = null;
      const last = line[line.length - 1];
      board.show(last.fen, { orientation: me, movable: null, lastMove: lastMoveOf(last) });
      const mine = myNodes(line);
      for (const n of mine) grade(cardId(n), !wrong.has(cardId(n)));
      bump('lines');
      done++;
      const clean = mine.length - wrong.size;
      const mate = last.san.endsWith('#');
      panel(
        wrong.size ? `Line finished: ${clean} of ${mine.length} moves right first time.` : `Perfect: all ${mine.length} moves right first time.`,
        wrong.size ? 'warn' : 'good',
        h('div',
          wrong.size ? h('p.muted.small', 'The moves you missed will come back in the next lines.') : null,
          h('div.row',
            button('Next line', start, 'primary'),
            mate ? null : button('Play it out', () => nav('play', {
              fen: last.fen, userColor: me, title: `${course.name}: play on`,
              back: { name: 'drill', params: { courseId: course.id } },
            })),
            button('Done', () => nav('today')),
          ),
        ),
      );
    }

    start();
    return () => { clearTimeout(timer); board.onMove = null; };
  },
};
