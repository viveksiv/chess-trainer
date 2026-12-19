// Openings that ship with the app. The text in curly brackets is the explanation shown in Learn mode.
export const BUILTIN_COURSES = [
  {
    id: 'traxler',
    name: 'Traxler Counterattack',
    color: 'b',
    pgn: `
1. e4 e5 {Take your share of the centre.} 2. Nf3 Nc6 {Develop a knight and defend the e5 pawn.} 3. Bc4 Nf6 {The Two Knights Defence. You attack the e4 pawn and invite White's knight to jump to g5.}
4. Ng5 {White attacks f7 twice, with the knight and the bishop.}
  (4. Nc3 Nxe4 {The fork trick. If White takes the knight, ...d5 forks the bishop and the knight and you win a piece back.}
   5. Nxe4 d5 {Pawn fork: it attacks the bishop on c4 and the knight on e4. One of them falls.}
   6. Bd3 dxe4 {Take the knight. Material is level again.}
   7. Bxe4 Bd6 {Develop and protect the e5 pawn. Material is equal and your pieces come out easily.})
4... Bc5 {The Traxler. You ignore the threat to f7 and point your own bishop at f2, the weak square next to White's king. From here it is a race.}
5. Nxf7 {The knight forks your queen and rook. Do not move the queen yet: attack first.}
  (5. Bxf7+ Ke7 {Step up with the king. The knight protects the bishop, so you cannot take it. White's two pieces are now awkwardly placed.}
   6. Bb3
     (6. O-O h6 {Attack the knight. It is the only thing protecting the bishop on f7.}
      7. Nf3 Kxf7 {The knight left, so the bishop was free. You have won a piece for a pawn.})
   6... d6 {Opens the diagonal for your c8 bishop and supports the e5 pawn.}
   7. Nf7
     (7. O-O Bg4 {Develop with an attack on the queen.}
      8. Qe1 Qd7 {Connects your rooks. Next comes ...Raf8 with pressure down the f-file.})
   7... Qf8 {The queen steps out of the fork and onto the f-file, lining up on f2. Let White take the rook.}
   8. Nxh8 Bxf2+ {Sacrifice on f2. Your queen on f8 stands behind it.}
   9. Kxf2
     (9. Kf1 Bg4 {Develop with an attack on the queen. White's king is still caught on the f-file in front of your queen.})
   9... Nxe4+ {Double check: the knight checks from e4 and uncovers the queen on f8. In a double check the king has to move.}
   10. Kg1
     (10. Ke1 Qf2# {Mate. The knight on e4 protects the queen.})
     (10. Ke3 Qf2+ {Keep checking. The king is driven into the open.}
      11. Kxe4 Bf5+ {The bishop joins with check. The queen protects it, so the king cannot take.}
      12. Kd5 Qd4# {Mate in the middle of the board.})
   10... Qf2# {Mate. The knight on e4 protects the queen.})
  (5. O-O O-O {Castle. Your rook now defends f7, so the attack there is over.}
   6. Nxf7 Rxf7 {Take the knight.}
   7. Bxf7+ Kxf7 {White gave a bishop and a knight for a rook and a pawn. In the middlegame the two pieces are usually worth more.})
5... Bxf2+ {Sacrifice the bishop to pull the king out. Whether the king takes or not, your knight and queen come in with checks.}
6. Kxf2
  (6. Kf1 Qe7 {Move the queen out of the fork and leave the bishop on f2. If the knight takes the rook in the corner, it is out of the game.}
   7. Nxh8 d5 {Open the centre and the diagonal of your c8 bishop, hitting the bishop on c4.}
   8. exd5 Nd4 {The knight takes a strong central square. ...Bg4 is coming.}
   9. c3 Bg4 {Attack the queen.}
   10. Qa4+ Nd7 {Block the check with the knight from f6.}
   11. cxd4 Qf6 {The queen comes to the f-file behind your bishop. When the bishop moves from f2, it will be a discovered check.}
   12. dxe5 Qf4 {Threatening a discovered check from the bishop on f2. White's pieces are far from the king and cannot help.})
6... Nxe4+ {The knight takes with check and opens the diagonal for your queen to reach h4.}
7. Kg1
  (7. Ke1 Qh4+ {Check. Every answer loses for White.}
   8. Kf1
     (8. Ke2 Qf2+ {Drive the king forward.}
      9. Kd3 Nc5+ {Knight check. It also takes away the b3 square.}
      10. Kc3 Qd4# {Mate. Both knights and the e5 pawn cover the squares around the king.})
     (8. g3 Nxg3 {Take the pawn. If the h-pawn takes back, your queen takes the rook on h1 with check. If not, the knight moves away with a discovered check.}
      9. hxg3
        (9. Nxh8 Ne4+ {Discovered check from the queen.}
         10. Ke2 Qf2+ {Drive the king forward.}
         11. Kd3 Nc5+ {Knight check.}
         12. Kc3 Qd4# {Mate.})
      9... Qxh1+ {Win the rook with check.}
      10. Ke2 Nd4+ {Another check. The king has to step away from the queen.}
      11. Kd3 Qxd1 {You have won the queen.})
   8... Qf2# {Mate. The knight on e4 protects the queen.})
7... Qh4 {Threatens mate on f2. The queen has also left d8, so the knight's fork now only hits the rook.}
8. Qf3
  (8. Nxh8 Qf2# {White took the rook and forgot about f2.})
  (8. g3 Nxg3 {Sacrifice the knight to rip open the king. If the pawn takes, the queen takes back with check.}
   9. hxg3 Qxg3+ {Check. The king has almost no cover left.}
   10. Kf1 Rf8 {Bring the rook to the f-file. The knight on f7 is now pinned to the king.}
   11. Qh5 d5 {Open the line for your c8 bishop and attack the bishop on c4.}
   12. Bxd5 Nb4 {Attack the bishop on d5 and the pawn on c2.}
   13. Bb3 Nxc2 {Take the pawn and attack the rook. If the bishop takes the knight, it stops protecting f7.}
   14. Bxc2 Rxf7+ {The knight has lost its protector. Take it with check.}
   15. Ke2 Bg4+ {Check that also attacks the queen on h5. You win the queen.})
8... Nd4 {Attack the queen. It has to keep guarding f2, so it has very few squares.}
9. Qf1
  (9. Nd6+ Nxd6 {Take with the knight: it steps out of the queen's attack and now hits the bishop on c4.}
   10. Qg3 Qxg3 {Trade queens.}
   11. hxg3 Nxc4 {Take the bishop. You are a piece ahead.})
9... Rf8 {The rook comes to the f-file and attacks the knight on f7. Behind the knight stands White's queen.}
10. d3 Nd6 {The knight is attacked, so it retreats, and from d6 it attacks both the bishop on c4 and the knight on f7.}
11. Nxd6+ cxd6 {Recapture. The f-file is now open and your rook attacks the queen, which also has to keep guarding f2.}
12. Qd1 Qf2# {Mate. The queen stopped guarding f2, and the rook on f8 protects your queen.}
*`,
  },
];
