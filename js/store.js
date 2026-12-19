// All progress lives in the browser's localStorage on this device.
import { parsePgn, link, strip, addMove } from './pgn.js';
import { BUILTIN_COURSES } from './courses.js';

const KEY = 'chess-trainer.v1';
const INTERVALS = [0, 1, 3, 7, 14, 30, 60]; // days until a card comes back, by box

const DEFAULTS = () => ({
  version: 1,
  courses: [],
  srs: {},
  mistakes: [],
  games: {},
  puzzle: { rating: 800, solved: {}, themes: {} },
  daily: {},
  settings: {
    username: '', site: 'lichess', level: 4,
    targets: { mistakes: 8, lines: 3, puzzles: 8, endgames: 1 },
    gamesPerFetch: 5, analysisDepth: 10,
  },
});

export const state = load();

function load() {
  let s = DEFAULTS();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = merge(s, JSON.parse(raw));
  } catch (e) { console.warn('Could not read saved progress', e); }
  for (const b of BUILTIN_COURSES) {
    // Bundled openings are rebuilt from the app's own file on every start (so note updates arrive),
    // then any moves you added yourself are merged back in.
    const tree = parsePgn(b.pgn);
    const saved = s.courses.find(c => c.id === b.id);
    if (saved) { mergeTree(tree, saved.tree); saved.tree = tree; saved.name = b.name; saved.builtin = true; }
    else s.courses.unshift({ id: b.id, name: b.name, color: b.color, builtin: true, tree });
  }
  s.courses.forEach(c => link(c.tree));
  return s;
}

function mergeTree(target, source) {
  for (const child of source.children || []) {
    let t;
    try { t = addMove(target, child.san); } catch (e) { continue; }
    if (!t.comment && child.comment) t.comment = child.comment;
    mergeTree(t, child);
  }
}

function merge(base, saved) {
  const out = { ...base, ...saved };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  out.settings.targets = { ...base.settings.targets, ...((saved.settings || {}).targets || {}) };
  out.puzzle = { ...base.puzzle, ...(saved.puzzle || {}) };
  return out;
}

let timer = null;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(saveNow, 200);
}
let saveHook = null;
export function setSaveHook(fn) { saveHook = fn; }
export function saveNow() {
  clearTimeout(timer);
  state.savedAt = Date.now();
  localStorage.setItem(KEY, serialize());
  if (saveHook) saveHook();
}
export function serialize() {
  return JSON.stringify({ ...state, courses: state.courses.map(c => ({ ...c, tree: strip(c.tree) })) });
}
export function restore(json) {
  const parsed = JSON.parse(json);
  if (!parsed || !Array.isArray(parsed.courses)) throw new Error('This is not a Chess Trainer backup file.');
  clearTimeout(timer);
  localStorage.setItem(KEY, JSON.stringify(parsed));
}
export function resetAll() { clearTimeout(timer); localStorage.removeItem(KEY); }

// ---- days ----
export function today() {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
}

// ---- spaced repetition ----
export function card(id) { return state.srs[id]; }
export function isNew(id) { return !state.srs[id]; }
export function isDue(id) { const c = state.srs[id]; return !c || c.due <= today(); }
export function grade(id, ok) {
  const c = state.srs[id] || { box: 0, due: today(), seen: 0, lapses: 0 };
  c.seen++;
  c.last = today();
  if (ok) c.box = Math.min(c.box + 1, INTERVALS.length - 1);
  else { c.box = 0; c.lapses++; }
  c.due = today() + (ok ? INTERVALS[c.box] : 0);
  state.srs[id] = c;
  save();
}

// ---- daily counters and streak ----
export function bump(kind, n = 1) {
  const d = today();
  const row = state.daily[d] || (state.daily[d] = { mistakes: 0, lines: 0, puzzles: 0, endgames: 0 });
  row[kind] = (row[kind] || 0) + n;
  save();
}
export function todayCounts() {
  return state.daily[today()] || { mistakes: 0, lines: 0, puzzles: 0, endgames: 0 };
}
export function dayDone(d, targets) {
  const row = state.daily[d];
  if (!row) return false;
  // A day counts once any training was done; the session screen shows how much of the plan is left.
  return (row.mistakes + row.lines + row.puzzles + row.endgames) > 0;
}
export function streak() {
  let n = 0;
  let d = today();
  if (!dayDone(d)) d--; // today not started yet does not break the streak
  while (dayDone(d)) { n++; d--; }
  return n;
}

// ---- courses ----
export function courseById(id) { return state.courses.find(c => c.id === id); }
export function addCourse(name, color, pgn) {
  const tree = parsePgn(pgn);
  const id = 'c' + Date.now().toString(36);
  const course = { id, name, color, builtin: false, tree };
  state.courses.push(course);
  saveNow();
  return course;
}
export function removeCourse(id) {
  state.courses = state.courses.filter(c => c.id !== id);
  for (const k of Object.keys(state.srs)) if (k.startsWith(id + ':') || k.startsWith('ln:' + id + ':')) delete state.srs[k];
  saveNow();
}
// Cards of a course: every position where it is the player's turn and the file has a move.
export function courseCards(course) {
  const ids = [];
  const walk = n => {
    if (n.children.length && n.fen.split(' ')[1] === course.color) ids.push(course.id + ':' + n.id);
    n.children.forEach(walk);
  };
  walk(course.tree);
  return ids;
}
