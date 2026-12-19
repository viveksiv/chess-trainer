import { h, button, toast, sideName } from '../ui.js';
import { state, courseCards, isDue, isNew, card, addCourse, removeCourse } from '../store.js';
import { leafPaths } from '../pgn.js';
import { courseProgress } from '../guide.js';

export default {
  tab: 'openings',
  board: false,
  mount({ el, nav }) {
    el.append(h('h1', 'Openings'), h('p.muted', 'Each opening is one file of lines. Learn it first, then drill it until the moves are automatic.'));

    for (const co of state.courses) {
      const cards = courseCards(co);
      const due = cards.filter(id => !isNew(id) && isDue(id)).length;
      const fresh = cards.filter(id => isNew(id)).length;
      const prog = courseProgress(co);
      el.append(h('div.card',
        h('div.row.spread',
          h('div.row', { style: 'flex-wrap:nowrap' }, h('div.tile', co.color === 'w' ? '♔' : '♚'),
            h('div', h('h2', co.name), h('div.muted.small', `You play ${sideName(co.color)} · ${leafPaths(co.tree).length} lines · ${cards.length} moves to know`))),
          h('div.row', prog.new ? h('span.tag', `${prog.new} new`) : null, prog.learning ? h('span.tag.due', `${prog.learning} learning`) : null, h('span.tag.good', `${prog.mastered} of ${prog.total} mastered`)),
        ),
        h('div.seg', ['m', 'l', 'n'].map((k, i) => { const n = [prog.mastered, prog.learning, prog.new][i]; return n ? h('i.' + k, { style: `flex-grow:${n}` }) : null; })),
        h('div.row', { style: 'margin-top:12px' },
          button('Learn', () => nav('learn', { courseId: co.id }), 'primary'),
          button('Drill', () => nav('drill', { courseId: co.id })),
          co.builtin ? null : button('Delete', () => {
            if (confirm(`Delete "${co.name}" and its progress?`)) { removeCourse(co.id); nav('openings'); }
          }, 'danger'),
        ),
      ));
    }

    const name = h('input', { type: 'text', placeholder: 'e.g. Italian Game as White', autocomplete: 'off' });
    const color = h('select', null, h('option', { value: 'w' }, 'I play White'), h('option', { value: 'b' }, 'I play Black'));
    const pgn = h('textarea', { placeholder: '1. e4 e5 2. Nf3 Nc6 (2... d6 3. d4) 3. Bc4 ...', spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
    const err = h('p.status.bad');
    el.append(h('div.card',
      h('h2', 'Add an opening'),
      h('p.muted.small', 'Paste a PGN with all the lines, including side lines in brackets. Notes in curly brackets become the explanations in Learn mode.'),
      h('label.field', h('span', 'Name'), name),
      h('label.field', h('span', 'Your side'), color),
      h('label.field', h('span', 'PGN'), pgn),
      err,
      button('Add opening', () => {
        err.textContent = '';
        if (!name.value.trim()) { err.textContent = 'Give the opening a name.'; return; }
        try {
          const co = addCourse(name.value.trim(), color.value, pgn.value);
          toast(`Added "${co.name}"`);
          nav('openings');
        } catch (e) { err.textContent = e.message; }
      }, 'primary'),
    ));
  },
};
