// Today: one big button that runs the whole session in order, plus the list to pick a part yourself.
import { h, button, progressBar } from '../ui.js';
import { state, streak } from '../store.js';
import { tasks, goNext } from '../guide.js';

const ICONS = { lines: '♟️', puzzles: '🧩', mistakes: '🔍', endgames: '👑' };

export default {
  tab: 'today',
  board: false,
  mount({ el, nav }) {
    const list = tasks();
    const active = list.filter(t => t.target > 0);
    const next = active.find(t => t.done < t.target);
    const started = active.some(t => t.done > 0);
    const s = streak();

    el.append(h('div.row.spread', { style: 'margin-bottom:12px' }, h('h1', "Today's training"), h('div.streak', s ? `🔥 ${s}-day streak` : '🔥 Start your streak today')));

    if (next) {
      el.append(h('div.card.hero',
        h('div.grow',
          h('div.hero-step', `Step ${active.indexOf(next) + 1} of ${active.length}`),
          h('h2', `${started ? 'Next' : 'First'}: ${next.title}`),
          h('p', 'Press the button and keep pressing Next. The app chooses what to practise, and stops when today is done.'),
          button(started ? 'Continue' : 'Start', () => goNext(nav), 'light'),
        ),
        h('div.hero-art', '♞'),
      ));
    } else {
      el.append(h('div.card.hero',
        h('div.grow',
          h('h2', 'All done for today'),
          h('p', 'Well done. Come back tomorrow: the app will repeat what needs repeating and add something new.'),
        ),
        h('div.hero-art', '🏆'),
      ));
    }

    el.append(h('h3.section', 'Or pick one part yourself'));
    for (const task of list) {
      const complete = task.target > 0 && task.done >= task.target;
      el.append(h('div.card.task.k-' + task.key + (complete ? '.done' : ''),
        h('div.tile', complete ? '✓' : ICONS[task.key] || '♟️'),
        h('div.grow',
          h('h2', task.title),
          h('div.muted.small', task.sub),
          task.target > 0 ? h('div', { style: 'margin-top:8px' }, progressBar(task.done, task.target)) : null,
          task.target > 0 ? h('div.muted.small', { style: 'margin-top:4px' }, `${Math.min(task.done, task.target)} of ${task.target} done` + (task.done > task.target ? ` (+${task.done - task.target} extra)` : '')) : null,
        ),
        button(complete ? 'More' : task.label || 'Open', () => task.go(nav, false), complete ? '' : 'primary'),
      ));
    }
    if (!state.settings.username) {
      el.append(h('div.card',
        h('h3', 'Connect your games'),
        h('p.muted.small', 'Add your Lichess or Chess.com username under My games. The app then finds your mistakes and turns them into puzzles.'),
        button('Go to My games', () => nav('games'), 'small'),
      ));
    }
  },
};
