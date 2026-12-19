import { parsePgn, leafPaths, pathText, moveLabel, mainlineSans } from '../app/js/pgn.js';
import { BUILTIN_COURSES } from '../app/js/courses.js';
import { Chess } from '../app/vendor/chess.js';
const c = BUILTIN_COURSES[0];
const root = parsePgn(c.pgn);
const leaves = leafPaths(root);
console.log('lines:', leaves.length);
let nodes = 0, blackMoves = 0, noComment = [], badMate = [];
const walk = n => n.children.forEach(ch => {
  nodes++;
  const black = n.fen.split(' ')[1] === 'b';
  if (black) { blackMoves++; if (!ch.comment && ch.ply > 6) noComment.push(pathText(ch)); }
  const ck = new Chess(ch.fen);
  if (ch.san.endsWith('#') !== ck.isCheckmate()) badMate.push(pathText(ch));
  if (ch.san.endsWith('+') !== (ck.isCheck() && !ck.isCheckmate())) badMate.push('check? ' + pathText(ch));
  walk(ch);
});
walk(root);
console.log('nodes', nodes, 'black moves', blackMoves);
console.log('black moves without a note:', noComment);
console.log('mate/check marks wrong:', badMate);
for (const l of leaves) console.log(' -', pathText(l[l.length - 1]).split(' ').slice(-3).join(' '), '| mate:', new Chess(l[l.length-1].fen).isCheckmate());
console.log(moveLabel(leaves[0][7]));
console.log(mainlineSans('[Event "x"]\n\n1. e4 {[%clk 0:10:00]} 1... e5 {[%clk 0:09:58]} 2. Nf3 Nc6 1-0'));
