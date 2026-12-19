import { Board } from './board.js';
import { h, clear } from './ui.js';
import today from './views/today.js';
import openings from './views/openings.js';
import learn from './views/learn.js';
import drill from './views/drill.js';
import play from './views/play.js';
import puzzles from './views/puzzles.js';
import games from './views/games.js';
import review from './views/review.js';
import endgames from './views/endgames.js';
import settings from './views/settings.js';
import { guideInfo } from './guide.js';
import { startSync } from './sync.js';

const TABS = [
  ['today', 'Today', '🏠'], ['openings', 'Openings', '♟️'], ['puzzles', 'Puzzles', '🧩'],
  ['games', 'My games', '🔍'], ['endgames', 'Endgames', '👑'], ['settings', 'Settings', '⚙️'],
];
const VIEWS = { today, openings, learn, drill, play, puzzles, games, review, endgames, settings };

const tabsEl = document.getElementById('tabs');
const panel = document.getElementById('panel');
const page = document.getElementById('page');
const guideEl = document.getElementById('guide');
const board = new Board(document.getElementById('board'));

let cleanup = null;
let current = null;
let currentTab = null;

for (const [name, label, icon] of TABS) {
  tabsEl.append(h('button', { onclick: () => nav(name), 'data-tab': name, type: 'button' }, h('span.ti', icon), h('span', label)));
}

export function nav(name, params = {}) {
  const view = VIEWS[name] || VIEWS.today;
  const tab = params.tab || view.tab;
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  board.onMove = null;
  board.clearShapes();
  clear(panel);
  clear(page);
  document.body.classList.toggle('with-board', !!view.board);
  for (const b of tabsEl.children) b.classList.toggle('active', b.dataset.tab === tab);
  current = name;
  currentTab = tab;
  document.body.dataset.tab = tab;
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  showGuide(!!params.guided);
  const el = view.board ? panel : page;
  el.scrollTop = 0;
  try {
    cleanup = view.mount({ board, el, nav, params }) || null;
  } catch (e) {
    console.error(e);
    el.append(h('div.card', h('h2', 'Something went wrong'), h('p', String(e.message || e))));
  }
  if (view.board) requestAnimationFrame(() => board.redraw());
}

function showGuide(on) {
  const info = on ? guideInfo() : null;
  document.body.classList.toggle('guided', !!info);
  clear(guideEl);
  if (!info) return;
  guideEl.append(
    h('button.guide-x', { type: 'button', 'aria-label': 'Leave today\'s training', onclick: () => nav('today') }, '✕'),
    h('div.bar.guide-bar', h('div.bar-fill', { style: `width:${Math.max(4, info.pct)}%` })),
    h('div.guide-text', `${info.title} ${Math.min(info.done + 1, info.target)}/${info.target}`),
  );
}

window.addEventListener('hashchange', () => {
  const tab = location.hash.slice(1);
  if (TABS.some(t => t[0] === tab) && currentTab !== tab) nav(tab);
});

window.chessTrainer = { board, nav }; // handy for testing from the browser console

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

page.append(h('p.muted', 'Loading your saved progress…'));
document.body.classList.remove('with-board');
await startSync();

const first = location.hash.slice(1);
nav(TABS.some(t => t[0] === first) ? first : 'today');

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline mode unavailable', e));
}
