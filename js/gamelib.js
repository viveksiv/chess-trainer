// Fetching your games from Lichess or Chess.com, finding your blunders with the engine,
// and comparing each game with your opening files.
import { Chess } from '../vendor/chess.js';
import { engine } from './engine.js';
import { mainlineSans } from './pgn.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export async function fetchGames(site, username, max) {
  const games = await (site === 'chesscom' ? fetchChessCom(username, max) : fetchLichess(username, max));
  for (const g of games) g.sans = normalise(g.sans);
  return games.filter(g => g.sans.length >= 2);
}

// Replays the moves so every move is written exactly the way the opening files write it.
function normalise(sans) {
  const chess = new Chess();
  const out = [];
  for (const san of sans) {
    try { out.push(chess.move(san).san); } catch (e) { break; }
  }
  return out;
}

async function fetchLichess(username, max) {
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${max}&moves=true&finished=true`;
  const res = await fetch(url, { headers: { Accept: 'application/x-ndjson' } });
  if (res.status === 404) throw new Error(`Lichess has no player called "${username}".`);
  if (res.status === 429) throw new Error('Lichess asked us to slow down. Wait a minute and try again.');
  if (!res.ok) throw new Error('Lichess returned an error (' + res.status + ').');
  const text = await res.text();
  const games = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const g = JSON.parse(line);
    if (g.variant !== 'standard' || !g.moves || g.initialFen) continue;
    const name = side => (g.players[side] && g.players[side].user ? g.players[side].user.name : (g.players[side] && g.players[side].aiLevel ? 'Computer' : 'Anonymous'));
    games.push({
      id: 'li:' + g.id, url: 'https://lichess.org/' + g.id, white: name('white'), black: name('black'),
      sans: g.moves.split(' '), winner: g.winner ? g.winner[0] : null, timeout: g.status === 'outoftime', date: g.createdAt,
    });
  }
  return games;
}

async function fetchChessCom(username, max) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`;
  const res = await fetch(base);
  if (res.status === 404) throw new Error(`Chess.com has no player called "${username}".`);
  if (!res.ok) throw new Error('Chess.com returned an error (' + res.status + ').');
  const archives = (await res.json()).archives || [];
  const games = [];
  for (let i = archives.length - 1; i >= 0 && games.length < max && i >= archives.length - 3; i--) {
    const month = await (await fetch(archives[i])).json();
    const list = (month.games || []).slice().reverse();
    for (const g of list) {
      if (games.length >= max) break;
      if (g.rules !== 'chess' || !g.pgn || (g.initial_setup && g.initial_setup !== START)) continue;
      let sans;
      try { sans = mainlineSans(g.pgn); } catch (e) { continue; }
      const winner = g.white.result === 'win' ? 'w' : g.black.result === 'win' ? 'b' : null;
      games.push({
        id: 'cc:' + g.url.split('/').pop(), url: g.url, white: g.white.username, black: g.black.username,
        sans, winner, timeout: g.white.result === 'timeout' || g.black.result === 'timeout', date: g.end_time * 1000,
      });
    }
  }
  return games;
}

export function colorOf(game, username) {
  const u = username.toLowerCase();
  if (game.white.toLowerCase() === u) return 'w';
  if (game.black.toLowerCase() === u) return 'b';
  return null;
}

const clamp = cp => Math.max(-1000, Math.min(1000, cp));

function phaseOf(fen, ply) {
  if (ply < 20) return 'opening';
  const pieces = fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').length;
  return pieces <= 6 ? 'endgame' : 'middlegame';
}

// Runs the engine over a game and returns the player's biggest mistakes (at most 3).
export async function analyseGame(game, me, depth, onProgress) {
  const chess = new Chess();
  const fens = [chess.fen()];
  const moves = [];
  for (const san of game.sans.slice(0, 160)) {
    let m;
    try { m = chess.move(san); } catch (e) { break; }
    moves.push(m);
    fens.push(chess.fen());
  }
  const evals = [];
  for (let i = 0; i < fens.length; i++) {
    evals.push(await engine.analyse(fens[i], { depth }));
    if (onProgress) onProgress((i + 1) / fens.length);
  }
  const found = [];
  for (let i = 0; i < moves.length; i++) {
    if (moves[i].color !== me) continue;
    const before = clamp(evals[i].cp);
    const after = clamp(-evals[i + 1].cp);
    const drop = before - after;
    const played = moves[i].from + moves[i].to + (moves[i].promotion || '');
    const best = evals[i].best;
    if (drop < 200 || before <= -500 || after >= 600 || !best || best === played) continue;
    let bestSan = best;
    try { bestSan = new Chess(fens[i]).move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] }).san; } catch (e) { continue; }
    found.push({
      id: game.id + ':' + i, fen: fens[i], best, bestSan, bestCp: evals[i].cp, played, playedSan: moves[i].san,
      drop, phase: phaseOf(fens[i], i), url: game.url, color: me, moveNo: Math.floor(i / 2) + 1,
      opponent: me === 'w' ? game.black : game.white, date: game.date,
    });
  }
  found.sort((a, b) => b.drop - a.drop);
  return { mistakes: found.slice(0, 3), count: found.length, plies: moves.length };
}

// Compares a game with the opening files for the colour the player had.
// Returns the best match: how far the game followed a file and who left it first.
export function findDeviation(game, me, courses) {
  let best = null;
  for (const course of courses) {
    if (course.color !== me) continue;
    let node = course.tree;
    let i = 0;
    for (; i < game.sans.length; i++) {
      const child = node.children.find(c => c.san === game.sans[i]);
      if (!child) break;
      node = child;
    }
    if (!best || i > best.ply) {
      const ended = !node.children.length;
      const mover = node.fen.split(' ')[1];
      best = {
        courseId: course.id, courseName: course.name, ply: i, nodeId: node.id,
        by: ended ? 'end' : i >= game.sans.length ? 'short' : mover === me ? 'you' : 'opp',
        played: game.sans[i] || null, expected: node.children.map(c => c.san), moveNo: Math.floor(i / 2) + 1,
      };
    }
  }
  return best && best.ply >= 2 ? best : null;
}
