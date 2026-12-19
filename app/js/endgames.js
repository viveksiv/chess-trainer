// Must-know endgame positions. You play them out against the computer at full strength.
// goal 'win': deliver checkmate. goal 'draw': do not lose.
export const ENDGAMES = [
  { id: 'kq', group: 'Basic checkmates', name: 'Queen against a lone king', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', me: 'w', goal: 'win',
    tip: 'Use the queen to shrink the box the king lives in, bring your own king up, and watch out for stalemate when the king is in the corner.' },
  { id: 'kr', group: 'Basic checkmates', name: 'Rook against a lone king', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', me: 'w', goal: 'win',
    tip: 'The rook cuts the king off along a rank or file. Your king must come and face the enemy king; then the rook checks and takes away another row.' },
  { id: 'krr', group: 'Basic checkmates', name: 'Two rooks: the ladder', fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', me: 'w', goal: 'win',
    tip: 'The rooks take turns checking, one row at a time, pushing the king to the edge. If the king attacks a rook, swing it to the far side.' },
  { id: 'kbb', group: 'Basic checkmates', name: 'Two bishops against a lone king', fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', me: 'w', goal: 'win',
    tip: 'Keep the bishops side by side so they build a wall, use your king to help, and drive the enemy king into a corner.' },

  { id: 'kp6', group: 'King and pawn', name: 'King on the sixth rank in front of the pawn', fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', me: 'w', goal: 'win',
    tip: 'With your king on the sixth rank in front of the pawn you always win. Step to the side so your king controls the queening square, then push.' },
  { id: 'kptempo', group: 'King and pawn', name: 'Winning the opposition with a spare pawn move', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', me: 'w', goal: 'win',
    tip: 'The kings face each other and it is your move, which is bad for you. A quiet pawn move passes the turn, and then the enemy king has to give way.' },
  { id: 'kphold', group: 'King and pawn', name: 'Holding the draw against king and pawn', fen: '4k3/8/8/3KP3/8/8/8/8 b - - 0 1', me: 'b', goal: 'draw',
    tip: 'Stay in front of the pawn. When you must step back, go straight back, so that you can face the enemy king when it comes forward.' },
  { id: 'square', group: 'King and pawn', name: 'The square of the pawn', fen: '8/8/8/5k2/P7/8/8/7K b - - 0 1', me: 'b', goal: 'draw',
    tip: 'Draw a square from the pawn to its queening square. If your king can step inside that square, it catches the pawn.' },
  { id: 'breakthrough', group: 'King and pawn', name: 'The pawn breakthrough', fen: '7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1', me: 'w', goal: 'win',
    tip: 'Three pawns face three pawns and the kings are far away. Sacrifice two pawns in the right order and the third one runs through.' },
  { id: 'reti', group: 'King and pawn', name: 'Chasing two things at once (Réti)', fen: '7K/8/k1P5/7p/8/8/8/8 w - - 0 1', me: 'w', goal: 'draw',
    tip: 'It looks lost: your king cannot catch the h-pawn. Walk diagonally, so each step both chases the pawn and helps your own pawn.' },

  { id: 'lucena', group: 'Rook endings', name: 'Building a bridge (Lucena)', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', goal: 'win',
    tip: 'Your king is stuck in front of its pawn. Check the enemy king away, bring your rook to the fourth rank, then walk your king out and block the checks with the rook.' },
  { id: 'philidor', group: 'Rook endings', name: 'The third-rank defence (Philidor)', fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', me: 'b', goal: 'draw',
    tip: 'Put your rook on your third rank so the enemy king cannot come forward. When the pawn advances to that rank, drop the rook to the far end and check from behind.' },

  { id: 'qvp', group: 'Queen against pawn', name: 'Queen against a centre pawn on the seventh', fen: '7K/8/8/8/8/8/3pk3/Q7 w - - 0 1', me: 'w', goal: 'win',
    tip: 'Check until the king has to step in front of its own pawn. That gives you one free move to bring your king closer. Repeat.' },
  { id: 'qvbp', group: 'Queen against pawn', name: 'The bishop-pawn stalemate trick', fen: '8/8/8/8/8/K5Q1/5p2/6k1 b - - 0 1', me: 'b', goal: 'draw',
    tip: 'With a pawn on the f-file or c-file you can run into the corner. If the queen takes the pawn, it is stalemate.' },
  { id: 'wrongbishop', group: 'Fortresses', name: 'Bishop and the wrong rook pawn', fen: '7k/8/8/8/8/7P/8/5B1K b - - 0 1', me: 'b', goal: 'draw',
    tip: 'The bishop does not control the corner where the pawn queens. Keep your king in or next to that corner and you cannot be driven out.' },
];
