// Small UI helpers: elements, press/long-press, sheets, toasts, form controls.
import { icon } from './icons.js';

export function h(tag, attrs = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) { if (p.startsWith('--')) e.style.setProperty(p, x); else e.style[p] = x; }
    else e.setAttribute(k, v === true ? '' : v);
  }
  // Mouse users get a tooltip from the accessible label.
  if (attrs && attrs['aria-label'] && !attrs.title) e.title = attrs['aria-label'];
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}

/** Tap + long-press on one element, without fighting native scrolling. */
export function press(el, { onTap, onLong, longMs = 520 } = {}) {
  let t = null, sx = 0, sy = 0, fired = false, active = false;
  const cancel = () => { clearTimeout(t); t = null; active = false; el.classList.remove('pressing'); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    active = true; fired = false; sx = e.clientX; sy = e.clientY;
    el.classList.add('pressing');
    if (onLong) t = setTimeout(() => { fired = true; el.classList.remove('pressing'); navigator.vibrate?.(10); onLong(e); }, longMs);
  });
  el.addEventListener('pointermove', (e) => { if (active && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  el.addEventListener('pointerup', (e) => { if (!active) return; const wasFired = fired; cancel(); if (!wasFired && onTap) onTap(e); });
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', () => { if (active && !fired) cancel(); });
  // Right-click does what a long press does (mouse only, so a long touch never fires it twice).
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!onLong || fired || (e.pointerType && e.pointerType !== 'mouse')) return;
    cancel(); onLong(e);
  });
}

/** Open sheets, newest last, so Esc can close the top one. */
export const openSheets = [];

/** Modal sheet. Returns { el, body, close }. */
export function sheet({ title, cls = '', onClose, actions } = {}) {
  const body = h('div.sheet-body');
  const head = h('div.sheet-head', {},
    h('div.sheet-title', { text: title || '' }),
    actions || null,
    h('button.icon-btn', { 'aria-label': 'Close', html: icon('close'), onclick: () => close() }));
  const panel = h(`div.sheet ${cls}`, {}, head, body);
  const back = h('div.sheet-backdrop', {}, panel);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  document.body.appendChild(back);
  requestAnimationFrame(() => back.classList.add('open'));
  let closed = false;
  openSheets.push(close);
  function close() {
    if (closed) return; closed = true;
    const i = openSheets.indexOf(close); if (i >= 0) openSheets.splice(i, 1);
    back.classList.remove('open');
    setTimeout(() => back.remove(), 280);
    onClose?.();
  }
  return { el: panel, body, head, close, setTitle: (t) => { head.firstChild.textContent = t; } };
}

let toastT;
export function toast(msg, kind = '') {
  let t = document.getElementById('toast-pill');
  if (!t) { t = h('div', { id: 'toast-pill' }); document.body.appendChild(t); }
  t.className = 'show ' + kind;
  t.textContent = msg;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = ''; }, 2600);
}

export function toggle(checked, onchange) {
  const input = h('input', { type: 'checkbox', role: 'switch' });
  input.checked = !!checked;
  input.addEventListener('change', () => onchange(input.checked));
  return h('label.switch', {}, input, h('span.switch-track', {}, h('span.switch-thumb')));
}

export function segmented(choices, value, onchange) {
  const wrap = h('div.seg');
  const render = () => {
    wrap.innerHTML = '';
    for (const c of choices) {
      wrap.append(h('button' + (String(c.v) === String(value) ? '.on' : ''), {
        text: c.label, onclick: () => { value = c.v; render(); onchange(c.v); },
      }));
    }
  };
  render();
  return wrap;
}

export function swatches(choices, value, onchange, opts = {}) {
  const wrap = h('div.swatches');
  value ??= choices[0]?.v;
  const render = () => {
    wrap.innerHTML = '';
    for (const c of choices) {
      const sw = h('button.swatch' + (c.v === value ? '.on' : ''), { 'aria-label': c.label, onclick: () => { value = c.v; render(); onchange(c.v); } },
        h('span.swatch-dot', { style: { background: c.color } }),
        h('span.swatch-label', { text: c.label }));
      wrap.append(sw);
    }
    // Any colour: the system colour picker, opened by tapping the swatch itself.
    if (opts.custom) {
      const isHex = /^#[0-9a-f]{6}$/i.test(value || '');
      let timer;
      const input = h('input.swatch-input', { type: 'color', value: isHex ? value : '#4a7bd0', 'aria-label': 'Pick any colour' });
      const dot = h('span.swatch-dot.swatch-custom' + (isHex ? '.set' : ''), { style: isHex ? { background: value } : {} }, input);
      const apply = (fire) => {
        value = input.value; dot.style.background = value; dot.classList.add('set');
        wrap.querySelectorAll('.swatch.on').forEach((x) => x.classList.remove('on')); dot.parentNode.classList.add('on');
        clearTimeout(timer); if (fire) onchange(value); else timer = setTimeout(() => onchange(value), 180);
      };
      input.addEventListener('input', () => apply(false));
      input.addEventListener('change', () => apply(true));
      wrap.append(h('label.swatch' + (isHex ? '.on' : ''), {}, dot, h('span.swatch-label', { text: 'Custom' })));
    }
  };
  render();
  return wrap;
}

export function row(label, control, sub) {
  return h('div.row', {}, h('div.row-text', {}, h('div.row-label', { text: label }), sub instanceof Node ? sub : sub ? h('div.row-sub', { text: sub }) : null), control);
}

/** Pick an entity: a button showing the current one, which opens a searchable list (homes can have thousands of entities). */
const SEGMENT = /(^|[ _])segment[ _]?\d+\b/i; // per-LED "segment" lights (Govee and similar): hidden until you search for them
export function entitySelect(store, value, groups, onchange, noneLabel = 'None') {
  const label = () => (!value ? noneLabel : store.get(value) ? store.name(value) : value + ' (missing)');
  const text = h('span.ep-text', { text: label() });
  const btn = h('button.select.ep-btn', { type: 'button' }, text);
  btn.addEventListener('click', () => {
    const sh = sheet({ title: 'Choose', cls: 'ep-sheet' });
    const q = h('input.text-in.ep-search', { type: 'search', placeholder: 'Search by name, room or entity id', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const list = h('div.ep-list');
    const all = [];
    for (const [glabel, domains] of groups) for (const st of store.list(domains)) {
      const id = st.entity_id, name = store.name(id), area = store.area(id) || '';
      all.push({ id, name, area, glabel, hay: `${name} ${area} ${id}`.toLowerCase(), seg: SEGMENT.test(name) || SEGMENT.test(id) });
    }
    const choose = (id) => { value = id; text.textContent = label(); sh.close(); onchange(id); };
    const draw = () => {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      // Segments stay out of the way unless you ask for them ("segment" in the search) or nothing else matches.
      const wantSeg = words.some((w) => w.startsWith('seg'));
      const matched = all.filter((e) => words.every((w) => e.hay.includes(w)));
      const plain = matched.filter((e) => !e.seg || e.id === value);
      const hits = wantSeg || (words.length && !plain.length) ? matched : plain;
      const hiddenSegs = matched.length - hits.length;
      // Best first when searching: names that start with the search, then the rest; otherwise grouped as before.
      if (words.length) hits.sort((a, b) => (b.name.toLowerCase().startsWith(words[0]) - a.name.toLowerCase().startsWith(words[0])) || (a.seg - b.seg) || a.name.localeCompare(b.name));
      const shown = hits.slice(0, 120), out = [];
      if (!words.length) out.push(h('button.ent-row.ep-row' + (!value ? '.sel' : ''), { onclick: () => choose(null) }, h('div.ent-text', {}, h('div.ent-name', { text: noneLabel }))));
      let lastGroup = null;
      for (const e of shown) {
        if (!words.length && e.glabel !== lastGroup) { lastGroup = e.glabel; out.push(h('div.set-sub.ep-group', { text: e.glabel })); }
        out.push(h('button.ent-row.ep-row' + (e.id === value ? '.sel' : ''), { onclick: () => choose(e.id) },
          h('div.ent-text', {}, h('div.ent-name', { text: e.name }), h('div.ent-sub', { text: [e.area, e.id].filter(Boolean).join('  ·  ') }))));
      }
      if (!hits.length) out.push(h('div.about.small', { text: 'Nothing matches. Try fewer letters, or part of the entity id.' }));
      if (hits.length > shown.length) out.push(h('div.about.small', { text: `Showing the first ${shown.length} of ${hits.length}. Type more to narrow it down.` }));
      if (hiddenSegs) out.push(h('div.about.small', { text: `${hiddenSegs} light segment${hiddenSegs === 1 ? ' is' : 's are'} hidden (single sections of a light strip). Add “segment” to your search to see them.` }));
      list.replaceChildren(...out);
    };
    q.addEventListener('input', draw);
    sh.body.append(q, list);
    draw();
    list.querySelector('.sel')?.scrollIntoView({ block: 'center' });
    if (document.body.classList.contains('mouse')) q.focus();
  });
  return btn;
}
