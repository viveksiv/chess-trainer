// Offline support. Online: always fetch the newest files and keep a copy.
// Offline: serve the saved copy. Requests to other sites (Lichess, Chess.com) are not touched.
const CACHE = 'chess-trainer-v4';
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png',
  'vendor/chess.js', 'vendor/chessground.min.js', 'vendor/chessground.base.css', 'vendor/chessground.brown.css', 'vendor/chessground.cburnett.css',
  'vendor/stockfish/stockfish-19-lite-single.js', 'vendor/stockfish/stockfish-19-lite-single.wasm',
  'data/puzzles.json',
  'js/app.js', 'js/board.js', 'js/courses.js', 'js/endgames.js', 'js/engine.js', 'js/gamelib.js', 'js/guide.js', 'js/pgn.js', 'js/store.js', 'js/sync.js', 'js/ui.js',
  'js/views/today.js', 'js/views/openings.js', 'js/views/learn.js', 'js/views/drill.js', 'js/views/play.js', 'js/views/puzzles.js',
  'js/views/games.js', 'js/views/review.js', 'js/views/endgames.js', 'js/views/settings.js',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(event.request, copy)); }
      return res;
    }).catch(() => caches.match(event.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))),
  );
});
