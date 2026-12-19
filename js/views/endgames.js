import { h, button, sideName } from '../ui.js';
import { card, isDue } from '../store.js';
import { ENDGAMES } from '../endgames.js';
import { openEndgame, nextEndgame } from '../guide.js';

export default {
  tab: 'endgames',
  board: false,
  mount({ el, nav }) {
    el.append(h('h1', 'Endgames'), h('p.muted', 'Positions every strong player knows by heart. Play each one out against the computer at full strength. Positions you solve come back less and less often.'));
    const open = e => openEndgame(nav, e, false);
    const suggestion = nextEndgame();
    if (suggestion) {
      el.append(h('div.card.hero',
        h('div.grow', h('div.hero-step', 'Next up'), h('h2', suggestion.name), button('Play', () => open(suggestion), 'light')),
        h('div.hero-art', '👑')));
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
