import type { FounderProfile, StatKey } from '../core/types';
import { initials } from '../sim/founders';

/**
 * Tiny DOM helpers. No framework: screens are rebuilt with h() and
 * replaced wholesale, which is plenty for menus and a laptop UI.
 */
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs | null = null,
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') el.className = String(value);
      else if (key === 'text') el.textContent = String(value);
      else if (key === 'style' && typeof value === 'string') el.setAttribute('style', value);
      else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      } else if (key === 'value' && 'value' in el) {
        (el as HTMLInputElement).value = String(value);
      } else if (key === 'checked' && 'checked' in el) {
        (el as HTMLInputElement).checked = Boolean(value);
      } else if (value === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(value));
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function money(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}k`;
  return `${sign}$${Math.round(abs)}`;
}

export function pct(n: number, digits = 0): string {
  return `${(n * 100).toFixed(digits)}%`;
}

export function num(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

/** A portrait drawn with CSS boxes, matching the founder's 3D look. */
export function avatar(founder: FounderProfile, size = 64): HTMLElement {
  const a = founder.appearance;
  const hairHeight = a.hairStyle === 'bald' ? 0 : a.hairStyle === 'mohawk' ? 0.12 : a.hairStyle === 'long' ? 0.5 : 0.18;
  const el = h(
    'div',
    { class: 'avatar', style: `width:${size}px;height:${size}px`, title: founder.name, 'data-initials': initials(founder.name) },
    h('div', { class: 'avatar-shirt', style: `background:${a.shirt}` }),
    h('div', { class: 'avatar-head', style: `background:${a.skin}` },
      h('div', { class: 'avatar-eyes' }),
      a.accessory === 'glasses' ? h('div', { class: 'avatar-glasses' }) : null,
    ),
    hairHeight > 0
      ? h('div', {
          class: `avatar-hair hair-${a.hairStyle}`,
          style: `background:${a.hair};height:${hairHeight * 100}%`,
        })
      : null,
    a.accessory === 'beanie' || a.accessory === 'cap'
      ? h('div', { class: `avatar-hat hat-${a.accessory}`, style: `background:${a.shirt}` })
      : null,
    a.accessory === 'headphones' ? h('div', { class: 'avatar-headphones' }) : null,
  );
  return el;
}

const STAT_LABELS: Record<StatKey, string> = {
  hustle: 'Hustle',
  charisma: 'Charisma',
  tech: 'Tech',
  ethics: 'Ethics',
  network: 'Network',
};

export function statBars(stats: FounderProfile['stats']): HTMLElement {
  return h(
    'div',
    { class: 'stat-bars' },
    (Object.keys(STAT_LABELS) as StatKey[]).map((key) =>
      h(
        'div',
        { class: 'stat-row' },
        h('span', { class: 'stat-label', text: STAT_LABELS[key] }),
        h('span', { class: 'stat-track' }, h('span', { class: `stat-fill stat-${key}`, style: `width:${stats[key]}%` })),
        h('span', { class: 'stat-value', text: String(stats[key]) }),
      ),
    ),
  );
}

export function meter(value: number, max: number, cls = ''): HTMLElement {
  const w = Math.max(0, Math.min(100, (value / max) * 100));
  return h('span', { class: `meter ${cls}` }, h('span', { class: 'meter-fill', style: `width:${w}%` }));
}

/** Short-lived notification at the top of the screen. */
export function toast(root: HTMLElement, text: string, tone: 'info' | 'good' | 'bad' | 'devil' = 'info', ms = 3800): void {
  let host = root.querySelector<HTMLElement>('.toasts');
  if (!host) {
    host = h('div', { class: 'toasts' });
    root.append(host);
  }
  const t = h('div', { class: `toast toast-${tone}`, role: 'status', text });
  host.append(t);
  setTimeout(() => t.classList.add('toast-out'), ms - 400);
  setTimeout(() => t.remove(), ms);
}
