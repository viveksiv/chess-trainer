// Streams the public Lichess puzzle database (CC0) and keeps a small, balanced sample:
// a few puzzles per theme per rating band, plus puzzles from Two Knights positions.
// It stops reading as soon as the sample is full, so only part of the file is downloaded.
import zlib from 'node:zlib';
import readline from 'node:readline';
import fs from 'node:fs';
import { Readable } from 'node:stream';

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const OUT = process.argv[2];
const THEMES = ['mateIn1', 'mateIn2', 'hangingPiece', 'fork', 'pin', 'skewer', 'discoveredAttack',
  'backRankMate', 'sacrifice', 'kingsideAttack', 'deflection', 'trappedPiece', 'doubleCheck', 'endgame'];
const BANDS = [400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000];
const PER_BUCKET = 12;
const OPENING_MAX = 160;
const MAX_ROWS = 900000;

const buckets = new Map();
for (const t of THEMES) for (const b of BANDS) buckets.set(t + b, 0);
const kept = new Map();
let openingCount = 0;
let rows = 0;

const res = await fetch(URL);
if (!res.ok) throw new Error('HTTP ' + res.status);
const controller = Readable.fromWeb(res.body);
const rl = readline.createInterface({ input: controller.pipe(zlib.createZstdDecompress()) });

const full = () => openingCount >= OPENING_MAX && [...buckets.values()].every(n => n >= PER_BUCKET);

for await (const line of rl) {
  rows++;
  if (rows === 1) continue; // header
  const c = line.split(',');
  if (c.length < 10) continue;
  const [id, fen, moves, ratingS, rdS, popS, playsS, themesS, , openingS] = c;
  const rating = +ratingS;
  if (+rdS > 90 || +popS < 85 || +playsS < 300) continue;
  const band = BANDS.findLast(b => rating >= b);
  if (band === undefined || rating >= 2200) continue;
  const themes = themesS.split(' ').filter(t => THEMES.includes(t));
  let keep = false;
  for (const t of themes) {
    const k = t + band;
    if (buckets.get(k) < PER_BUCKET) { buckets.set(k, buckets.get(k) + 1); keep = true; }
  }
  const isOpening = /Two_Knights/.test(openingS || '');
  if (isOpening && openingCount < OPENING_MAX) { openingCount++; keep = true; }
  if (keep) {
    const tags = themes.slice();
    if (isOpening) tags.push('twoKnights');
    if (/Traxler/.test(openingS)) tags.push('traxler');
    kept.set(id, [id, fen, moves, rating, tags.join(' ')]);
  }
  if (rows % 100000 === 0) console.log(rows, 'rows,', kept.size, 'kept, opening', openingCount);
  if (rows >= MAX_ROWS || full()) break;
}
controller.destroy();
fs.writeFileSync(OUT, JSON.stringify([...kept.values()]));
const unfilled = [...buckets].filter(([, n]) => n < PER_BUCKET).map(([k, n]) => k + ':' + n);
console.log('done. rows read', rows, 'puzzles kept', kept.size, 'opening', openingCount);
console.log('traxler-tagged', [...kept.values()].filter(p => p[4].includes('traxler')).length);
console.log('unfilled buckets', unfilled.join(' ') || 'none');
process.exit(0);
