// PGN text -> move tree. Each node is one move; node.children[0] is the main continuation,
// the others are the variations written in brackets in the PGN.
import { Chess } from '../vendor/chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const TOKEN = /\{([^}]*)\}|(\()|(\))|(\$\d+)|(1-0|0-1|1\/2-1\/2|\*)|(\d+\.+)|([^\s(){}]+)/g;

export function parsePgn(pgn) {
  const fenTag = pgn.match(/\[FEN\s+"([^"]+)"\]/);
  const root = { san: null, uci: null, fen: fenTag ? fenTag[1] : START_FEN, comment: '', children: [] };
  const body = pgn.replace(/^\s*\[[^\]\n]*\]\s*$/gm, ' ').replace(/;[^\n]*/g, ' ');
  let cur = root;
  const stack = [];
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(body))) {
    if (m[1] !== undefined) {
      const text = m[1].replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      if (text) cur.comment = cur.comment ? cur.comment + ' ' + text : text;
    } else if (m[2]) {
      if (!cur.parent) throw new Error('A variation starts before any move.');
      stack.push(cur);
      cur = cur.parent;
    } else if (m[3]) {
      if (!stack.length) throw new Error('Unmatched closing bracket in the PGN.');
      cur = stack.pop();
    } else if (m[7]) {
      const san = m[7].replace(/[!?]+$/, '');
      if (/^\.+$/.test(san) || !san) continue;
      cur = addMove(cur, san);
    }
  }
  if (!root.children.length) throw new Error('No moves found in the PGN.');
  return link(root);
}

// Adds a move below `node` (or returns the existing child if the file already has it).
export function addMove(node, san) {
  const chess = new Chess(node.fen);
  let mv;
  try {
    mv = chess.move(san);
  } catch (e) {
    throw new Error(`"${san}" is not a legal move after ${pathText(node) || 'the start'}.`);
  }
  const existing = node.children.find(c => c.san === mv.san);
  if (existing) return existing;
  const child = {
    san: mv.san, uci: mv.from + mv.to + (mv.promotion || ''), fen: chess.fen(),
    comment: '', children: [], parent: node,
  };
  node.children.push(child);
  return child;
}

// Sets parent, ply and a stable id on every node. Call after loading from storage.
export function link(root) {
  root.id = 'r';
  root.ply = 0;
  root.parent = null;
  const walk = n => n.children.forEach((c, i) => {
    c.parent = n;
    c.ply = n.ply + 1;
    c.id = n.id + '.' + i;
    walk(c);
  });
  walk(root);
  return root;
}

export function strip(node) {
  return { san: node.san, uci: node.uci, fen: node.fen, comment: node.comment || '', children: node.children.map(strip) };
}

export function leafPaths(root) {
  const out = [];
  const walk = (n, path) => {
    if (!n.children.length) { if (path.length) out.push(path); return; }
    n.children.forEach(c => walk(c, path.concat(c)));
  };
  walk(root, []);
  return out;
}

export function pathTo(node) {
  const path = [];
  for (let n = node; n && n.parent; n = n.parent) path.unshift(n);
  return path;
}

export function turnOf(fen) { return fen.split(' ')[1]; }

function startInfo(fen) {
  const parts = fen.split(' ');
  return { num: parseInt(parts[5], 10) || 1, turn: parts[1] };
}

// "1. e4 e5 2. Nf3" for the moves leading to a node.
export function pathText(node) {
  const path = pathTo(node);
  if (!path.length) return '';
  const { num, turn } = startInfo(path[0].parent.fen);
  let n = num, t = turn, out = '';
  path.forEach((p, i) => {
    if (t === 'w') out += `${n}. ${p.san} `;
    else { out += (i === 0 ? `${n}... ` : '') + p.san + ' '; n++; }
    t = t === 'w' ? 'b' : 'w';
  });
  return out.trim();
}

// "5... Bxf2+" for a single node.
export function moveLabel(node) {
  const { num, turn } = startInfo(node.parent.fen);
  return turn === 'w' ? `${num}. ${node.san}` : `${num}... ${node.san}`;
}

// Main-line moves of a game PGN as a list of SAN strings.
export function mainlineSans(pgn) {
  const root = parsePgn(pgn);
  const sans = [];
  for (let n = root.children[0]; n; n = n.children[0]) sans.push(n.san);
  return sans;
}
