import { h, button, sideName } from '../ui.js';
import { card, isDue, grade, bump } from '../store.js';
import { ENDGAMES } from '../endgames.js';

export default {
  tab: 'endgames',
  board: false,
  mount({ el, nav }) {
    el.append(h('h1', 'Endgames'), h('p.muted', 'Positions every strong player knows by heart. Play each one out against the computer at full strength. Positions you solve come back less and less often.'));
    const open = e => nav('play', {
      tab: 'endgames', fen: e.fen, userColor: e.me, goal: e.goal, title: e.name, intro: e.tip,
      back: { name: 'endgames', params: {} },
      onResult: ok => { grade('eg:' + e.id, !!ok); bump('endgames'); },
    });
    const suggestion = ENDGAMES.find(e => !card('eg:' + e.id)) || ENDGAMES.find(e => isDue('eg:' + e.id));
    if (suggestion) {
      el.append(h('div.card', h('div.row.spread',
        h('div.grow', h('div.muted.small', 'Next up'), h('h2', suggestion.name)),
        button('Play', () => open(suggestion), 'primary'))));
    }
    let group = null, box = null;
    for (const e of ENDGAMES) {
      if (e.group !== group) { group = e.group; box = h('div.card', h('h2', group)); el.append(box); }
      const c = card('eg:' + e.id);
      const tag = !c ? h('span.tag', 'new') : c.box === 0 ? h('span.tag.due', 'try again') : isDue('eg:' + e.id) ? h('span.tag.due', 'due') : h('span.tag.good', 'done');
      box.append(h('div.list-item',
        h('div.grow', h('div', e.name), h('div.muted.small', `You are ${sideName(e.me)} · ${e.goal === 'win' ? 'win it' : 'hold the draw'}`)),
        tag, button('Play', () => open(e), 'small')));
    }
  },
};
