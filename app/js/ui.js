// Tiny DOM helpers.
export function h(sel, attrs, ...kids) {
  const [tag, ...classes] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs != null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

export function clear(el) { el.replaceChildren(); return el; }

export function button(label, onclick, cls = '') {
  return h('button.btn' + (cls ? '.' + cls : ''), { onclick, type: 'button' }, label);
}

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = h('div', { id: 'toast' }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

export function progressBar(done, target) {
  const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 100;
  return h('div.bar', h('div.bar-fill', { style: `width:${pct}%` }));
}

export const sideName = c => (c === 'w' ? 'White' : 'Black');
export const other = c => (c === 'w' ? 'b' : 'w');
export const lastMoveOf = node => (node && node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : null);

// Empties an element and adds new children, skipping null/false entries.
export function fill(el, ...kids) {
  el.replaceChildren();
  append(el, kids);
  return el;
}
