// Drill mode: you play your side from memory, the app plays the other side's moves from the file.
// Ways to go through the file:
//  - Guided (from Today): the app picks the variation. Ones due for a repeat come first, then the
//    next new one. Each is played from move one and repeated until it goes right.
//  - "In order": every variation in turn. When a line ends, the board goes back to the move where the
//    next variation branches off, the other side plays its different move, and you continue from there.
//  - "Mixed review": lines with new or due moves first, always from move one.
// A variation is mastered after three clean first tries on three different days.
import { h, button, fill, sideName, other, lastMoveOf } from '../ui.js';
import { state, save, courseById, isDue, isNew, grade, bump, card, today } from '../store.js';
import { leafPaths, pathText, moveLabel, turnOf } from '../pgn.js';
import { resolveMove } from '../board.js';
import { lineCardId, lineLevel, lineStage, stars, smartLine, goNext, MASTERED_BOX } from '../guide.js';

const MAX_REPEATS = 3;

export default {
  tab: 'openings',
  board: true,
  mount({ board, el, nav, params }) {
    const course = courseById(params.courseId) || state.courses[0];
    const me = course.color;
    const guided = !!params.guided;
    const lines = leafPaths(course.tree);
    const cardId = node => course.id + ':' + node.id;
    const pos = state.settings.walkPos || (state.settings.walkPos = {});
    let mode = guided ? 'smart' : state.settings.drillMode === 'mixed' ? 'mixed' : 'walk';
    let idx = guided ? smartLine(course) : Math.min(pos[course.id] || 0, lines.length - 1);
    let line, k, k0, wrong, tries, timer, lastLine = null, done = 0, branchNote = '', shown = idx;
    let attempt = 0, wasNew = false, lastNote = '', finished = false;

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

    function pickMixed() {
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

    // Starts a variation. `again` replays the same one.
    function start(again) {
      clearTimeout(timer);
      wrong = new Set();
      branchNote = ''; lastNote = ''; finished = false;
      if (again !== true) { attempt = 0; }
      attempt++;
      if (mode === 'mixed') {
        if (again !== true) line = pickMixed();
        idx = lines.indexOf(line);
        k0 = 0;
      } else {
        line = lines[idx];
        k0 = mode === 'walk' ? branchStart(idx) : 0;
        if (k0 > 0) {
          const now = line[k0], was = lines[idx - 1][k0];
          const who = turnOf(line[k0 - 1].fen) === me ? 'you play' : `${sideName(other(me))} plays`;
          branchNote = `Back to move ${moveLabel(now).split(' ')[0].replace(/\.+$/, '')}. This time ${who} ${moveLabel(now)} instead of ${was.san}.`;
        }
      }
      shown = idx;
      if (attempt === 1) wasNew = lineStage(course, line) === 'new';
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
      const level = lineLevel(course, line);
      const where = `Variation ${shown + 1} of ${lines.length} · ${stars(level)}` + (attempt > 1 ? ` · try ${attempt}` : '');
      fill(el,
        h('div.card',
          h('div.row.spread',
            h('div', h('h2', 'Drill: ' + course.name), h('div.muted.small', `You play ${sideName(me)} · ${where}`)),
            finished ? null : button('Restart', () => start(true), 'small'),
          ),
          h('div.moves-so-far', { style: 'margin-top:8px' }, pathText(before()) || 'Starting position'),
          guided ? null : h('div.row', { style: 'margin-top:10px' },
            button('In order', () => mode !== 'walk' && setMode('walk'), 'small' + (mode === 'walk' ? '.primary' : '')),
            button('Mixed review', () => mode !== 'mixed' && setMode('mixed'), 'small' + (mode === 'mixed' ? '.primary' : '')),
            mode === 'walk' ? button('‹', () => { idx = (idx - 1 + lines.length) % lines.length; start(); }, 'small') : null,
            mode === 'walk' ? button('›', () => { idx = (idx + 1) % lines.length; start(); }, 'small') : null,
            button('Learn mode', () => nav('learn', { courseId: course.id }), 'small'),
          ),
        ),
        h('div.card',
          branchNote ? h('p', branchNote) : null,
          h('p.status' + (statusClass ? '.' + statusClass : ''), statusText),
          lastNote && !extra ? h('p.note', lastNote) : null,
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
        timer = setTimeout(() => { k++; step(); }, first === true && k0 > 0 ? 1300 : k === 0 ? 350 : 500);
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
        lastNote = next.comment ? `${moveLabel(next)}: ${next.comment}` : '';
        k++;
        timer = setTimeout(step, 250);
        return;
      }
      const alt = mode !== 'smart' && mv && p.children.find(c => c.uci === mv.uci);
      if (alt) {
        // Another move from the file: carry on down that line instead.
        const through = lines.filter(l => l.includes(alt));
        line = through[Math.floor(Math.random() * through.length)];
        idx = lines.indexOf(line);
        k = alt.ply;
        board.onMove = null;
        board.show(alt.fen, { orientation: me, movable: null, lastMove: lastMoveOf(alt) });
        timer = setTimeout(step, 250);
        return;
      }
      tries++;
      wrong.add(cardId(p));
      board.show(p.fen, { orientation: me, movable: me, lastMove: lastMoveOf(p) });
      // A variation seen for the first time shows the answer straight away; later you get one more try.
      if (tries >= (wasNew && attempt === 1 ? 1 : 2)) {
        board.arrow(next.uci.slice(0, 2), next.uci.slice(2, 4));
        panel(`The move is ${moveLabel(next)}. Play it to continue.`, 'warn', next.comment ? h('p.note', next.comment) : null);
      } else {
        panel('Not the move from your file. Try once more.', 'bad');
      }
      board.onMove = (f, t) => onMove(f, t);
    }

    function finish() {
      board.onMove = null;
      finished = true;
      const last = line[line.length - 1];
      board.show(last.fen, { orientation: me, movable: null, lastMove: lastMoveOf(last) });
      const mine = myNodes(line, k0);
      for (const n of mine) grade(cardId(n), !wrong.has(cardId(n)));
      const missed = mine.filter(n => wrong.has(cardId(n))).length;
      const clean = missed === 0;
      // The variation's level only moves on the first try of the day, so repeating straight away
      // does not count as knowing it.
      const lineId = lineCardId(course, line);
      const before0 = lineLevel(course, line);
      if ((card(lineId) || {}).last !== today()) grade(lineId, clean && attempt === 1);
      const level = lineLevel(course, line);
      const counted = clean || attempt >= MAX_REPEATS;
      if (counted) { bump('lines'); done++; }

      const mate = last.san.endsWith('#');
      const walking = mode === 'walk';
      const retry = idx;
      if (walking) { idx = (idx + 1) % lines.length; pos[course.id] = idx; save(); }
      branchNote = '';
      lastNote = '';

      let text = mate ? 'Checkmate. ' : 'End of this line. ';
      text += clean ? (mine.length === 1 ? 'Right first time.' : `All ${mine.length} moves right.`) : `${mine.length - missed} of ${mine.length} moves right.`;
      let detail;
      if (!clean && attempt < MAX_REPEATS) detail = 'Play it again until every move is right.';
      else if (level >= MASTERED_BOX) detail = `Mastered ${stars(level)}. It will come back now and then so you do not forget it.`;
      else if (level > before0) detail = `Level ${level} of ${MASTERED_BOX} ${stars(level)}. It comes back on another day; three clean first tries and it is mastered.`;
      else if (clean) detail = `Good. It comes back tomorrow, and a clean first try then moves it up a level ${stars(level)}.`;
      else detail = 'This one needs more work. It will come back tomorrow.';

      const again = button('Play it again', () => { idx = retry; start(true); }, clean ? '' : 'primary');
      const onward = guided
        ? button('Next', () => goNext(nav), clean || attempt >= MAX_REPEATS ? 'primary' : '')
        : button(walking ? 'Next variation' : 'Next line', () => start(), clean ? 'primary' : '');
      panel(text, clean ? 'good' : 'warn',
        h('div',
          h('p.muted', detail),
          h('div.row',
            clean ? [onward, again] : attempt >= MAX_REPEATS ? [onward, again] : [again, onward],
            mate ? null : button('Play it out', () => nav('play', {
              fen: last.fen, userColor: me, title: `${course.name}: play on`,
              back: { name: 'drill', params: { courseId: course.id, guided } },
            })),
            guided ? null : button('Done', () => nav('today')),
          ),
        ),
      );
    }

    start();
    return () => { clearTimeout(timer); board.onMove = null; };
  },
};
