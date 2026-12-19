// Drill mode: you play your side from memory, the app plays the other side's moves from the file.
// Two ways to go through the file:
//  - "In order": every variation in turn. When a line ends, the board goes back to the move where the
//    next variation branches off, the other side plays its different move, and you continue from there.
//  - "Mixed review": lines with new or due moves first, always from move one.
import { h, button, fill, sideName, other, lastMoveOf } from '../ui.js';
import { state, save, courseById, isDue, isNew, grade, bump } from '../store.js';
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
    const pos = state.settings.walkPos || (state.settings.walkPos = {});
    let mode = state.settings.drillMode === 'mixed' ? 'mixed' : 'walk';
    let idx = Math.min(pos[course.id] || 0, lines.length - 1);
    let line, k, k0, wrong, tries, timer, lastLine = null, done = 0, branchNote = '', shown = 0;

    const before = () => (k > 0 ? line[k - 1] : course.tree);
    // The positions in a line, from index `from` on, where it is my turn to move.
    const myNodes = (l, from = 0) => l.map((_, i) => (i === 0 ? course.tree : l[i - 1])).filter((n, i) => i >= from && turnOf(n.fen) === me);

    function branchStart(i) {
      if (i === 0) return 0;
      const a = lines[i - 1], b = lines[i];
      let n = 0;
      while (n < a.length && n < b.length && a[n] === b[n]) n++;
      return n;
    }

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
      clearTimeout(timer);
      wrong = new Set();
      branchNote = '';
      if (mode === 'walk') {
        line = lines[idx];
        shown = idx;
        k0 = branchStart(idx);
        if (k0 > 0) {
          const now = line[k0], was = lines[idx - 1][k0];
          const who = turnOf(line[k0 - 1].fen) === me ? 'you play' : `${sideName(other(me))} plays`;
          branchNote = `Back to move ${moveLabel(now).split(' ')[0].replace(/\.+$/, '')}. This time ${who} ${moveLabel(now)} instead of ${was.san}.`;
        }
      } else {
        line = pickLine();
        k0 = 0;
      }
      lastLine = line;
      k = k0;
      step(true);
    }

    function setMode(m) {
      mode = m;
      state.settings.drillMode = m;
      save();
      start();
    }

    function panel(statusText, statusClass, extra) {
      const where = mode === 'walk' ? `Variation ${shown + 1} of ${lines.length}` : `${dueCount()} moves due`;
      fill(el,
        h('div.card',
          h('div.row.spread',
            h('div', h('h2', 'Drill: ' + course.name), h('div.muted.small', `You play ${sideName(me)} · ${where} · ${done} done this session`)),
            button('Learn mode', () => nav('learn', { courseId: course.id }), 'small'),
          ),
          h('div.moves-so-far', { style: 'margin-top:8px' }, pathText(before()) || 'Starting position'),
          h('div.row', { style: 'margin-top:10px' },
            button('In order', () => mode !== 'walk' && setMode('walk'), 'small' + (mode === 'walk' ? '.primary' : '')),
            button('Mixed review', () => mode !== 'mixed' && setMode('mixed'), 'small' + (mode === 'mixed' ? '.primary' : '')),
            mode === 'walk' ? button('‹', () => { idx = (idx - 1 + lines.length) % lines.length; start(); }, 'small') : null,
            mode === 'walk' ? button('›', () => { idx = (idx + 1) % lines.length; start(); }, 'small') : null,
          ),
        ),
        h('div.card',
          branchNote ? h('p', branchNote) : null,
          h('p.status' + (statusClass ? '.' + statusClass : ''), statusText),
          extra || null),
      );
    }

    function step(first) {
      clearTimeout(timer);
      const p = before();
      const next = line[k];
      if (!next) { finish(); return; }
      if (turnOf(p.fen) !== me) {
        board.onMove = null;
        board.show(p.fen, { orientation: me, movable: null, lastMove: lastMoveOf(p) });
        panel(`${sideName(other(me))} is moving…`, '');
        // Pause a little longer on the rewound position so the jump back is easy to see.
        timer = setTimeout(() => { k++; step(); }, first && k0 > 0 ? 1300 : k === 0 ? 350 : 500);
        return;
      }
      tries = 0;
      board.show(p.fen, { orientation: me, movable: me, lastMove: lastMoveOf(p) });
      panel('Your move.', '');
      board.onMove = (from, to) => onMove(from, to);
    }

    function onMove(from, to) {
      const p = before();
      const next = line[k];
      const mv = resolveMove(p.fen, from, to, next.uci[4]);
      if (mv && mv.uci === next.uci) {
        board.onMove = null;
        board.show(next.fen, { orientation: me, movable: null, lastMove: lastMoveOf(next) });
        k++;
        timer = setTimeout(step, 250);
        return;
      }
      const alt = mv && p.children.find(c => c.uci === mv.uci);
      if (alt) {
        // Another move from the file: carry on down that line instead.
        const through = lines.filter(l => l.includes(alt));
        line = through[Math.floor(Math.random() * through.length)];
        k = alt.ply;
        board.onMove = null;
        board.show(alt.fen, { orientation: me, movable: null, lastMove: lastMoveOf(alt) });
        timer = setTimeout(step, 250);
        return;
      }
      tries++;
      wrong.add(cardId(p));
      board.show(p.fen, { orientation: me, movable: me, lastMove: lastMoveOf(p) });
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
      const mine = myNodes(line, k0);
      for (const n of mine) grade(cardId(n), !wrong.has(cardId(n)));
      bump('lines');
      done++;
      const missed = mine.filter(n => wrong.has(cardId(n))).length;
      const mate = last.san.endsWith('#');
      const walking = mode === 'walk';
      const lastOne = walking && idx === lines.length - 1;
      const retry = idx;
      if (walking) { idx = (idx + 1) % lines.length; pos[course.id] = idx; save(); }
      branchNote = '';
      const text = (mate ? 'Checkmate. ' : 'End of this line. ')
        + (missed ? `${mine.length - missed} of ${mine.length} moves right first time.` : mine.length === 1 ? 'Right first time.' : `All ${mine.length} moves right first time.`)
        + (lastOne ? ' That was the last variation in the file.' : '');
      panel(text, missed ? 'warn' : 'good',
        h('div',
          h('div.row',
            button(walking ? (lastOne ? 'Start again from the first' : 'Next variation') : 'Next line', start, 'primary'),
            walking && missed ? button('Repeat this one', () => { idx = retry; start(); }) : null,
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
