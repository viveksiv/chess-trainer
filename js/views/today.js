import { h, button, progressBar } from '../ui.js';
import { state, todayCounts, streak, isDue, isNew, courseCards } from '../store.js';
import { ENDGAMES } from '../endgames.js';

function dueCards(course) {
  return courseCards(course).filter(id => isDue(id)).length;
}

export default {
  tab: 'today',
  board: false,
  mount({ el, nav }) {
    const t = state.settings.targets;
    const c = todayCounts();
    const dueMistakes = state.mistakes.filter(m => isDue('mk:' + m.id)).length;
    const courses = state.courses.map(co => ({ co, due: dueCards(co) })).sort((a, b) => b.due - a.due);
    const dueLines = courses.reduce((n, x) => n + x.due, 0);
    const endgamesLeft = ENDGAMES.filter(e => isDue('eg:' + e.id)).length;

    const tasks = [
      {
        key: 'mistakes', title: 'Fix your own mistakes',
        target: Math.min(t.mistakes, dueMistakes + c.mistakes),
        sub: state.mistakes.length
          ? (dueMistakes ? `${dueMistakes} position${dueMistakes === 1 ? '' : 's'} from your games to solve` : 'Nothing due today')
          : 'Import your games to start this deck',
        label: state.mistakes.length ? 'Start' : 'Import games',
        go: () => (dueMistakes ? nav('review') : nav('games')),
      },
      {
        key: 'lines', title: 'Opening lines', target: t.lines,
        sub: dueLines ? `${dueLines} move${dueLines === 1 ? '' : 's'} due in ${courses.filter(x => x.due).length} opening file(s)` : 'All lines are fresh. Practise anyway to stay sharp.',
        label: 'Start',
        go: () => {
          const co = courses[0].co;
          const untouched = courseCards(co).every(id => isNew(id));
          nav(untouched ? 'learn' : 'drill', { courseId: co.id });
        },
      },
      {
        key: 'puzzles', title: 'Tactics puzzles', target: t.puzzles,
        sub: `Your puzzle rating: ${Math.round(state.puzzle.rating)}`, label: 'Start', go: () => nav('puzzles'),
      },
      {
        key: 'endgames', title: 'One endgame position', target: t.endgames,
        sub: endgamesLeft ? `${endgamesLeft} of ${ENDGAMES.length} positions to practise` : 'All positions learned for now', label: 'Start',
        go: () => nav('endgames'),
      },
    ];

    const s = streak();
    el.append(
      h('div.row.spread', h('h1', "Today's session"), h('div.streak', s ? `${s}-day streak` : 'Start your streak today')),
      h('p.muted', 'About 20 to 30 minutes. Do them in any order.'),
    );
    for (const task of tasks) {
      const done = c[task.key] || 0;
      const complete = task.target === 0 ? false : done >= task.target;
      el.append(h('div.card.task' + (complete ? '.done' : ''),
        h('div.check', '✓'),
        h('div.grow',
          h('h2', task.title),
          h('div.muted.small', task.sub),
          task.target > 0 ? h('div', { style: 'margin-top:8px' }, progressBar(done, task.target)) : null,
          task.target > 0 ? h('div.muted.small', { style: 'margin-top:4px' }, `${Math.min(done, task.target)} of ${task.target} done` + (done > task.target ? ` (+${done - task.target} extra)` : '')) : null,
        ),
        button(complete ? 'More' : task.label, task.go, complete ? '' : 'primary'),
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
