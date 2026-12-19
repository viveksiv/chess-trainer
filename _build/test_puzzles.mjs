import fs from 'node:fs';
import { Chess } from '../app/vendor/chess.js';
const all = JSON.parse(fs.readFileSync('../app/data/puzzles.json', 'utf8'));
let bad = 0, evenLen = 0; const themes = {}; const bands = {};
for (const [id, fen, moves, rating, tags] of all) {
  const c = new Chess(fen); const ms = moves.split(' ');
  if (ms.length % 2) evenLen++;
  try { for (const u of ms) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { bad++; }
  for (const t of tags.split(' ')) themes[t] = (themes[t] || 0) + 1;
  const b = Math.floor(rating / 400) * 400; bands[b] = (bands[b] || 0) + 1;
}
console.log('puzzles', all.length, 'illegal', bad, 'odd move count', evenLen);
console.log('by rating', JSON.stringify(bands));
console.log('by theme', JSON.stringify(themes));
