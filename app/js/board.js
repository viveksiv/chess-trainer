// Thin wrapper around the Chessground board (the board Lichess uses; drag or tap-tap, touch friendly).
import { Chessground } from '../vendor/chessground.min.js';
import { Chess } from '../vendor/chess.js';

const COLOR = { w: 'white', b: 'black' };

function dests(chess) {
  const map = new Map();
  for (const m of chess.moves({ verbose: true })) {
    if (!map.has(m.from)) map.set(m.from, []);
    map.get(m.from).push(m.to);
  }
  return map;
}

export class Board {
  constructor(el) {
    this.onMove = null;
    this.cg = Chessground(el, {
      coordinates: true,
      animation: { enabled: true, duration: 220 },
      highlight: { lastMove: true, check: true },
      premovable: { enabled: false },
      draggable: { showGhost: true },
      drawable: { enabled: false, visible: true },
      movable: {
        free: false, color: undefined, showDests: true,
        events: { after: (from, to) => this.onMove && this.onMove(from, to) },
      },
    });
    window.addEventListener('resize', () => this.cg.redrawAll());
  }

  // Shows a position. `movable` is 'w', 'b' or null (locked).
  show(fen, { orientation, movable = null, lastMove = null, shapes = [] } = {}) {
    const chess = new Chess(fen);
    const turn = chess.turn();
    const config = {
      fen,
      turnColor: COLOR[turn],
      check: chess.isCheck() ? COLOR[turn] : false,
      lastMove: lastMove || undefined,
      movable: {
        color: movable && movable === turn ? COLOR[movable] : undefined,
        dests: movable && movable === turn ? dests(chess) : new Map(),
      },
    };
    if (orientation) config.orientation = COLOR[orientation];
    this.cg.set(config);
    this.cg.setAutoShapes(shapes);
  }

  arrow(from, to, brush = 'green') { this.cg.setAutoShapes([{ orig: from, dest: to, brush }]); }
  clearShapes() { this.cg.setAutoShapes([]); }
  redraw() { this.cg.redrawAll(); }
}

// Finds the legal move a board gesture means. Promotions become a queen unless `preferPromotion` says otherwise.
export function resolveMove(fen, from, to, preferPromotion) {
  const chess = new Chess(fen);
  const options = chess.moves({ verbose: true }).filter(m => m.from === from && m.to === to);
  if (!options.length) return null;
  let pick = options[0];
  if (options.length > 1) {
    pick = options.find(m => m.promotion === (preferPromotion || 'q')) || options[0];
  }
  chess.move({ from: pick.from, to: pick.to, promotion: pick.promotion });
  return { san: pick.san, uci: pick.from + pick.to + (pick.promotion || ''), from, to, fen: chess.fen() };
}

export function applyUci(fen, uci) {
  const chess = new Chess(fen);
  const mv = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return { san: mv.san, uci, from: mv.from, to: mv.to, fen: chess.fen() };
}
