import { h, button, toast } from '../ui.js';
import { state, save, serialize, restore, resetAll } from '../store.js';
import { LEVELS } from '../engine.js';

export default {
  tab: 'settings',
  board: false,
  mount({ el }) {
    const s = state.settings;
    const num = (label, get, set, min, max) => h('label.field', h('span', label),
      h('input', { type: 'number', inputMode: 'numeric', min, max, value: get(), onchange: e => {
        const v = Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min));
        e.target.value = v; set(v); save(); toast('Saved');
      } }));

    const fileInput = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        if (!confirm('Replace all progress on this device with the backup file?')) return;
        restore(await f.text());
        location.reload();
      } catch (err) { toast(err.message || 'Could not read that file.'); }
    } });

    el.append(
      h('h1', 'Settings'),
      h('div.card',
        h('h2', 'Daily session'),
        num('Mistake-deck positions per day', () => s.targets.mistakes, v => (s.targets.mistakes = v), 0, 30),
        num('Opening lines per day', () => s.targets.lines, v => (s.targets.lines = v), 0, 20),
        num('Puzzles per day', () => s.targets.puzzles, v => (s.targets.puzzles = v), 0, 50),
        num('Endgame positions per day', () => s.targets.endgames, v => (s.targets.endgames = v), 0, 5),
      ),
      h('div.card',
        h('h2', 'Computer opponent'),
        h('label.field', h('span', 'Strength when you play on from an opening line'),
          h('select', { onchange: e => { s.level = +e.target.value; save(); toast('Saved'); } },
            LEVELS.slice(1).map((L, i) => h('option', { value: i + 1, selected: i + 1 === s.level }, L.name)))),
        h('p.muted.small', 'Endgame positions always use full strength.'),
      ),
      h('div.card',
        h('h2', 'Game analysis'),
        num('Games to fetch each time', () => s.gamesPerFetch, v => (s.gamesPerFetch = v), 1, 20),
        num('Engine depth (higher is slower and more accurate)', () => s.analysisDepth, v => (s.analysisDepth = v), 6, 16),
      ),
      h('div.card',
        h('h2', 'Your data'),
        h('p.muted.small', 'All progress is stored only on this device, in this browser. Save a backup file now and then, or to move to another device.'),
        h('div.row',
          button('Save backup file', () => {
            const blob = new Blob([serialize()], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `chess-trainer-backup-${new Date().toISOString().slice(0, 10)}.json` });
            document.body.append(a); a.click(); a.remove();
          }),
          button('Load backup file', () => fileInput.click()),
          button('Erase everything', () => {
            if (confirm('Erase all progress, imported games and added openings on this device? This cannot be undone.')) { resetAll(); location.reload(); }
          }, 'danger'),
          fileInput,
        ),
      ),
      h('div.card',
        h('h2', 'About'),
        h('p.muted.small', 'Board: Chessground. Rules: chess.js. Engine: Stockfish (lite build). Puzzles: the Lichess puzzle database, released into the public domain. Games are read from the public Lichess and Chess.com APIs.'),
      ),
    );
  },
};
