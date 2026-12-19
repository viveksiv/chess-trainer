// The guided daily session: decides what to do next, so the player only has to press Next.
// Also holds the mastery rules for opening variations.
import { state, todayCounts, today, isDue, card, grade, bump } from './store.js';
import { ENDGAMES } from './endgames.js';
import { leafPaths } from './pgn.js';

export const MASTERED_BOX = 3; // three clean first tries, on three different days

// ---- opening variations ----
export const lineCardId = (course, line) => `ln:${course.id}:${line[line.length - 1].id}`;

export function lineLevel(course, line) {
  const c = card(lineCardId(course, line));
  return c ? Math.min(c.box, MASTERED_BOX) : 0;
}
export function lineStage(course, line) {
  const c = card(lineCardId(course, line));
  return !c ? 'new' : c.box >= MASTERED_BOX ? 'mastered' : 'learning';
}
export function stars(level) { return '★'.repeat(level) + '☆'.repeat(MASTERED_BOX - level); }

export function courseProgress(course) {
  const out = { new: 0, learning: 0, mastered: 0, total: 0, dueReviews: 0 };
  for (const line of leafPaths(course.tree)) {
    out[lineStage(course, line)]++;
    out.total++;
    const c = card(lineCardId(course, line));
    if (c && c.due <= today() && c.last !== today()) out.dueReviews++;
  }
  return out;
}

// Which variation to practise next: variations due for a repeat come first,
// then the next one never seen, in the order of the file.
export function smartLine(course) {
  const lines = leafPaths(course.tree);
  const cards = lines.map(l => card(lineCardId(course, l)));
  const t = today();
  let i = cards.findIndex(c => c && c.due <= t && c.last !== t);
  if (i < 0) i = cards.findIndex(c => !c);
  if (i < 0) {
    // Everything has been seen and nothing is due: take the weakest one not practised today.
    let best = -1;
    cards.forEach((c, n) => {
      if (c.last === t) return;
      if (best < 0 || c.box < cards[best].box || (c.box === cards[best].box && c.due < cards[best].due)) best = n;
    });
    i = best < 0 ? Math.floor(Math.random() * lines.length) : best;
  }
  return i;
}

function pickCourse() {
  const scored = state.courses.map(co => ({ co, p: courseProgress(co) }));
  return (scored.find(x => x.p.dueReviews > 0) || scored.find(x => x.p.new > 0) || scored[0]).co;
}

// ---- endgames ----
export function nextEndgame() {
  return ENDGAMES.find(e => !card('eg:' + e.id)) || ENDGAMES.find(e => isDue('eg:' + e.id)) || null;
}
export function openEndgame(nav, e, guided) {
  nav('play', {
    tab: 'endgames', fen: e.fen, userColor: e.me, goal: e.goal, title: e.name, intro: e.tip, guided,
    back: { name: 'endgames', params: {} },
    onResult: ok => { grade('eg:' + e.id, !!ok); bump('endgames'); },
  });
}

// ---- mistake deck ----
export const seenMistakes = new Set(); // positions already shown in this sitting
export function dueMistakes() {
  return state.mistakes.filter(m => isDue('mk:' + m.id) && !seenMistakes.has(m.id));
}

// ---- today's tasks, in the order the guided session does them ----
export function tasks() {
  const t = state.settings.targets;
  const c = todayCounts();
  const due = dueMistakes().length;
  const prog = state.courses.map(courseProgress);
  const reviews = prog.reduce((n, p) => n + p.dueReviews, 0);
  const fresh = prog.reduce((n, p) => n + p.new, 0);
  const mastered = prog.reduce((n, p) => n + p.mastered, 0);
  const total = prog.reduce((n, p) => n + p.total, 0);
  const eg = nextEndgame();
  return [
    {
      key: 'lines', title: 'Opening lines', target: t.lines, done: c.lines || 0,
      sub: `${mastered} of ${total} variations mastered · ${reviews} to repeat today · ${fresh} not seen yet`,
      go: (nav, guided) => nav('drill', { courseId: pickCourse().id, guided }),
    },
    {
      key: 'puzzles', title: 'Tactics puzzles', target: t.puzzles, done: c.puzzles || 0,
      sub: `Puzzle rating: ${Math.round(state.puzzle.rating)}`,
      go: (nav, guided) => nav('puzzles', { guided }),
    },
    {
      key: 'mistakes', title: 'Fix your own mistakes', target: Math.min(t.mistakes, due + (c.mistakes || 0)), done: c.mistakes || 0,
      sub: state.mistakes.length ? (due ? `${due} position${due === 1 ? '' : 's'} from your games to solve` : 'Nothing due today') : 'Import your games to start this deck',
      label: state.mistakes.length ? 'Start' : 'Import games',
      go: (nav, guided) => (due ? nav('review', { guided }) : nav('games')),
    },
    {
      key: 'endgames', title: 'One endgame position', target: eg ? t.endgames : Math.min(t.endgames, c.endgames || 0), done: c.endgames || 0,
      sub: eg ? `Next: ${eg.name}` : 'All positions learned for now',
      go: (nav, guided) => (guided && eg ? openEndgame(nav, eg, true) : nav('endgames')),
    },
  ];
}

export function nextTask() {
  return tasks().find(x => x.target > 0 && x.done < x.target) || null;
}

// Moves the guided session on: same kind of exercise until today's amount is done, then the next kind.
export function goNext(nav) {
  const t = nextTask();
  if (t) t.go(nav, true);
  else nav('today');
}

export function guideInfo() {
  const active = tasks().filter(x => x.target > 0);
  const cur = active.find(x => x.done < x.target);
  if (!cur) return null;
  const all = active.reduce((n, x) => n + x.target, 0);
  const got = active.reduce((n, x) => n + Math.min(x.done, x.target), 0);
  return { step: active.indexOf(cur) + 1, total: active.length, title: cur.title, done: cur.done, target: cur.target, pct: Math.round((got / all) * 100) };
}
