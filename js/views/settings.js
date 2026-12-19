import { h, button, toast } from '../ui.js';
import { state, save, serialize, restore, resetAll } from '../store.js';
import { LEVELS } from '../engine.js';
import { syncCode, status, onStatus, createSave, joinSave, leaveSave, pushNow } from '../sync.js';

function syncCard(nav) {
  const code = syncCode();
  const line = h('p.small');
  const show = () => {
    const s = status;
    line.className = 'small ' + (s.state === 'error' ? 'status bad' : 'muted');
    line.textContent = s.state === 'ok' ? 'Saved online at ' + new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.'
      : s.state === 'saving' ? 'Saving…' : s.state === 'error' ? 'Not saved online: ' + s.message : '';
  };
  const stop = onStatus(show);
  show();
  const err = h('p.status.bad');
  if (code) {
    return h('div.card',
      h('h2', 'Online save is on'),
      h('p.muted.small', 'Progress is saved online after every exercise and loaded when the app opens. To use another device, turn on online save there with this code:'),
      h('div.move-big', { style: 'user-select:text;-webkit-user-select:text;letter-spacing:1px;font-size:22px' }, code),
      h('p.muted.small', { style: 'margin-top:8px' }, 'Keep this code private and write it down. Anyone who has it can open and change this progress, and without it the online save cannot be recovered.'),
      line,
      h('div.row',
        button('Save now', () => pushNow()),
        button('Turn off on this device', () => {
          if (confirm('Stop saving online from this device? Progress stays on this device and the online copy is kept.')) { stop(); leaveSave(); nav('settings'); }
        }, 'danger')),
    );
  }
  const input = h('input', { type: 'text', placeholder: 'ABCD-EFGH-JKMN-PQRS-TUVW', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
  return h('div.card',
    h('h2', 'Online save'),
    h('p.muted.small', 'Right now progress is kept only in this browser, where it can be lost. Online save keeps a copy in a private database and lets you continue on another device. Only chess progress and the chess-site username are stored.'),
    h('div.row', button('Turn on online save', async e => {
      const b = e.currentTarget; b.disabled = true; err.textContent = '';
      try { await createSave(); stop(); nav('settings'); } catch (ex) { err.textContent = ex.message || String(ex); b.disabled = false; }
    }, 'primary')),
    h('label.field', { style: 'margin-top:14px' }, h('span', 'Already have a code from another device?'), input),
    err,
    button('Use this code', async e => {
      const b = e.currentTarget; err.textContent = '';
      if (!confirm('Replace the progress on this device with the online save for this code?')) return;
      b.disabled = true;
      try { await joinSave(input.value); } catch (ex) { err.textContent = ex.message || String(ex); b.disabled = false; }
    }),
  );
}

export default {
  tab: 'settings',
  board: false,
  mount({ el, nav }) {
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
      syncCard(nav),
      h('div.card',
        h('h2', 'Backup file'),
        h('p.muted.small', 'A copy of all progress in one file, in case you want to keep one yourself.'),
        h('div.row',
          button('Save backup file', () => {
            const blob = new Blob([serialize()], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `chess-trainer-backup-${new Date().toISOString().slice(0, 10)}.json` });
            document.body.append(a); a.click(); a.remove();
          }),
          button('Load backup file', () => fileInput.click()),
          button('Erase everything', () => {
            if (confirm('Erase all progress, imported games and added openings on this device? This cannot be undone.')) { leaveSave(); resetAll(); location.reload(); }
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
