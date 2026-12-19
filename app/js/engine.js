// Stockfish (lite, single-threaded WASM) running in a Web Worker, spoken to over UCI.
import { Chess } from '../vendor/chess.js';

const ENGINE_URL = new URL('../vendor/stockfish/stockfish-19-lite-single.js', import.meta.url);

// Strength presets for play-out games. `rand` is the chance of a random legal move.
export const LEVELS = [
  null,
  { name: '1 · Beginner', skill: 0, depth: 1, rand: 0.35 },
  { name: '2 · Novice', skill: 0, depth: 1, rand: 0.15 },
  { name: '3 · Casual', skill: 0, depth: 2, rand: 0 },
  { name: '4 · Club beginner', skill: 3, depth: 4, rand: 0 },
  { name: '5 · Club player', skill: 6, depth: 6, rand: 0 },
  { name: '6 · Strong club', skill: 10, depth: 8, rand: 0 },
  { name: '7 · Expert', skill: 15, depth: 10, rand: 0 },
  { name: '8 · Full strength', skill: 20, depth: 14, rand: 0 },
];

class Engine {
  constructor() {
    this.worker = null;
    this.ready = null;
    this.chain = Promise.resolve();
    this.listener = null;
    this.skill = 20;
  }

  init() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      try {
        this.worker = new Worker(ENGINE_URL);
      } catch (e) { reject(e); return; }
      this.worker.onerror = e => reject(new Error('The chess engine failed to load: ' + (e.message || 'unknown error')));
      this.worker.onmessage = ev => {
        const line = typeof ev.data === 'string' ? ev.data : '';
        if (line === 'uciok') this.worker.postMessage('isready');
        else if (line === 'readyok' && !this.started) { this.started = true; resolve(); }
        else if (this.listener) this.listener(line);
      };
      this.worker.postMessage('uci');
    });
    return this.ready;
  }

  // Runs one search. Returns { best, cp, mate, pv } with the score from the side to move's view.
  analyse(fen, { depth = 10, skill = 20 } = {}) {
    const job = async () => {
      await this.init();
      const chess = new Chess(fen);
      if (chess.isGameOver()) {
        return { best: null, cp: chess.isCheckmate() ? -10000 : 0, mate: chess.isCheckmate() ? 0 : null, pv: [] };
      }
      return new Promise(resolve => {
        let last = { cp: 0, mate: null, pv: [] };
        this.listener = line => {
          if (line.startsWith('info') && line.includes(' pv ')) {
            const cp = line.match(/score cp (-?\d+)/);
            const mate = line.match(/score mate (-?\d+)/);
            const pv = line.split(' pv ')[1].trim().split(/\s+/);
            if (mate) { const n = +mate[1]; last = { mate: n, cp: n > 0 ? 10000 - n * 10 : -10000 - n * 10, pv }; }
            else if (cp) last = { mate: null, cp: +cp[1], pv };
          } else if (line.includes('CRITICAL ERROR')) {
            console.warn(line);
          } else if (line.startsWith('bestmove')) {
            this.listener = null;
            const best = line.split(/\s+/)[1];
            resolve({ ...last, best: best === '(none)' ? null : best });
          }
        };
        if (skill !== this.skill) {
          this.worker.postMessage('setoption name Skill Level value ' + skill);
          this.skill = skill;
        }
        this.worker.postMessage('position fen ' + fen);
        this.worker.postMessage('go depth ' + depth);
      });
    };
    const p = this.chain.then(job, job);
    this.chain = p.catch(() => {});
    return p;
  }

  // Picks a move for the computer at one of the LEVELS.
  async play(fen, level) {
    const L = LEVELS[level] || LEVELS[4];
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true });
    if (!legal.length) return null;
    if (L.rand && Math.random() < L.rand) {
      const m = legal[Math.floor(Math.random() * legal.length)];
      return m.from + m.to + (m.promotion || '');
    }
    const r = await this.analyse(fen, { depth: L.depth, skill: L.skill });
    return r.best;
  }
}

export const engine = new Engine();

export function uciToMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined };
}

// Describes an evaluation in plain words for the player.
export function describeCp(cp) {
  if (cp >= 9000) return 'forced mate for you';
  if (cp <= -9000) return 'forced mate against you';
  const p = Math.abs(cp) / 100;
  if (p < 0.5) return 'about equal';
  const size = p < 1.5 ? 'slightly' : p < 3 ? 'clearly' : 'completely';
  return cp > 0 ? `${size} better for you` : `${size} worse for you`;
}
