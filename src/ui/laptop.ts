import type { InboxMessage } from '../core/types';
import { SECTOR_LABELS, STAGE_LABELS, isTerminalStage } from '../core/types';
import { getFounder } from '../sim/founders';
import { INVESTORS, getInvestor } from '../sim/funding';
import { LEVEL_LABELS } from '../sim/exposure';
import { getScheme } from '../sim/temptation';
import type { Simulation } from '../sim/simulation';
import { renderDeckEditor } from './deckEditor';
import { avatar, clear, h, meter, money, num, pct, toast } from './dom';

/**
 * The laptop: a fake operating system where the startup actually gets run.
 * Apps: Deck, Inbox, Investors, Dashboard, Valley News and The List.
 */
export type AppId = 'deck' | 'inbox' | 'investors' | 'dashboard' | 'news' | 'list';

const APPS: { id: AppId; label: string; icon: string }[] = [
  { id: 'deck', label: 'Deck', icon: '📊' },
  { id: 'inbox', label: 'Inbox', icon: '✉️' },
  { id: 'investors', label: 'Sand Hill', icon: '💰' },
  { id: 'dashboard', label: 'Dashboard', icon: '📈' },
  { id: 'news', label: 'Valley News', icon: '📰' },
  { id: 'list', label: 'The List', icon: '🏆' },
];

export interface LaptopCallbacks {
  onClose: () => void;
  onEndMonth: () => void;
  onDeckChanged: () => void;
}

export class Laptop {
  readonly el: HTMLElement;
  private app: AppId = 'deck';
  private selectedMessage: string | null = null;
  private body: HTMLElement;
  private topbar: HTMLElement;
  private dock: HTMLElement;
  private offChanged: (() => void) | null = null;
  private pending = false;
  isOpen = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly sim: Simulation,
    private readonly cb: LaptopCallbacks,
  ) {
    this.topbar = h('header', { class: 'os-topbar' });
    this.dock = h('nav', { class: 'os-dock', 'aria-label': 'Apps' });
    this.body = h('main', { class: 'os-body' });
    this.el = h(
      'div',
      { class: 'laptop', id: 'laptop', role: 'dialog', 'aria-label': 'Laptop' },
      h('div', { class: 'laptop-bezel' }, h('div', { class: 'laptop-screen' }, this.topbar, h('div', { class: 'os-main' }, this.dock, this.body))),
    );
  }

  open(app?: AppId): void {
    if (app) this.app = app;
    if (!this.isOpen) {
      this.root.append(this.el);
      this.isOpen = true;
      // Re-render on sim changes, but never rebuild the deck editor under the cursor.
      this.offChanged = this.sim.events.on('changed', () => this.scheduleRefresh());
    }
    this.render();
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.remove();
    this.isOpen = false;
    this.offChanged?.();
    this.offChanged = null;
    this.cb.onClose();
  }

  switchTo(app: AppId): void {
    this.app = app;
    this.render();
  }

  private scheduleRefresh(): void {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      if (!this.isOpen) return;
      this.renderTopbar();
      this.renderDock();
      if (this.app !== 'deck') this.renderBody();
    });
  }

  render(): void {
    this.renderTopbar();
    this.renderDock();
    this.renderBody();
  }

  private renderTopbar(): void {
    const sim = this.sim;
    const p = sim.player;
    const runway = sim.playerRunway();
    const over = sim.over || isTerminalStage(p.stage);
    this.topbar.replaceChildren(
      h('div', { class: 'os-brand' }, h('strong', { text: p.name }), h('span', { class: 'stage-pill', text: STAGE_LABELS[p.stage] })),
      h('div', { class: 'os-stats' },
        h('span', null, 'Cash ', h('strong', { text: money(p.cash) })),
        h('span', null, 'Runway ', h('strong', { text: Number.isFinite(runway) ? `${runway.toFixed(1)} mo` : '∞' })),
        h('span', { id: 'focus-left' }, 'Focus ', h('strong', { text: `${sim.focus}/${sim.focusPerMonth()}` })),
        h('span', null, h('strong', { text: sim.dateLabel() })),
      ),
      h('div', { class: 'os-actions' },
        h('button', {
          class: `btn btn-small ${sim.focus === 0 && !over ? 'btn-primary pulse' : ''}`,
          id: 'btn-end-month',
          onclick: () => this.cb.onEndMonth(),
          text: over ? 'Advance a month (spectating)' : 'End Month',
        }),
        h('button', { class: 'btn btn-small btn-ghost', id: 'btn-close-laptop', onclick: () => this.close(), title: 'Close (Esc)', text: '✕' }),
      ),
    );
  }

  private renderDock(): void {
    const unread = this.sim.unreadCount();
    this.dock.replaceChildren(
      ...APPS.map((app) =>
        h(
          'button',
          {
            class: `dock-app${app.id === this.app ? ' active' : ''}`,
            'data-app': app.id,
            onclick: () => this.switchTo(app.id),
          },
          h('span', { class: 'dock-icon', text: app.icon, 'aria-hidden': 'true' }),
          h('span', { text: app.label }),
          app.id === 'inbox' && unread > 0 ? h('span', { class: 'badge', text: String(unread) }) : null,
        ),
      ),
    );
  }

  private renderBody(): void {
    clear(this.body);
    this.body.dataset.app = this.app;
    switch (this.app) {
      case 'deck':
        this.body.append(renderDeckEditor(this.sim, this.cb.onDeckChanged));
        break;
      case 'inbox':
        this.body.append(this.inboxApp());
        break;
      case 'investors':
        this.body.append(this.investorsApp());
        break;
      case 'dashboard':
        this.body.append(this.dashboardApp());
        break;
      case 'news':
        this.body.append(this.newsApp());
        break;
      case 'list':
        this.body.append(this.listApp());
        break;
    }
  }

  private notify(text: string, tone: 'info' | 'good' | 'bad' | 'devil' = 'info'): void {
    toast(this.root, text, tone);
  }

  // ------------------------------------------------------------ inbox

  private inboxApp(): HTMLElement {
    const sim = this.sim;
    const selected = sim.inbox.find((m) => m.id === this.selectedMessage) ?? sim.inbox[0] ?? null;
    if (selected && !selected.read) sim.markRead(selected.id);
    const list = h(
      'ul',
      { class: 'inbox-list' },
      sim.inbox.map((m) =>
        h(
          'li',
          {
            class: `inbox-item kind-${m.kind}${m.read ? '' : ' unread'}${selected?.id === m.id ? ' active' : ''}${m.resolved ? ' resolved' : ''}`,
            onclick: () => {
              this.selectedMessage = m.id;
              this.renderBody();
              this.renderDock();
            },
          },
          h('div', { class: 'inbox-from', text: m.from }),
          h('div', { class: 'inbox-subject', text: m.subject }),
          h('div', { class: 'inbox-date', text: sim.dateLabel(m.month) }),
        ),
      ),
    );
    return h('div', { class: 'inbox' }, list, selected ? this.messageView(selected) : h('div', { class: 'empty', text: 'Inbox zero. Enjoy it.' }));
  }

  private messageView(m: InboxMessage): HTMLElement {
    const actions: HTMLElement[] = [];
    if (!m.resolved && m.ref) {
      if (m.kind === 'temptation') {
        actions.push(
          h('button', {
            class: 'btn btn-devil',
            id: 'btn-accept-scheme',
            onclick: () => {
              const r = this.sim.acceptScheme(m.ref!);
              this.notify(r.message, 'devil');
            },
            text: 'Do it',
          }),
          h('button', {
            class: 'btn',
            id: 'btn-decline-scheme',
            onclick: () => this.notify(this.sim.declineScheme(m.ref!).message, 'good'),
            text: 'Hang up',
          }),
        );
      } else if (m.kind === 'termSheet') {
        actions.push(
          h('button', {
            class: 'btn btn-primary',
            id: 'btn-sign',
            onclick: () => {
              const r = this.sim.acceptTermSheet(m.ref!);
              this.notify(r.message, r.ok ? 'good' : 'bad');
            },
            text: 'Sign the term sheet',
          }),
          h('button', { class: 'btn', onclick: () => this.notify(this.sim.declineTermSheet(m.ref!).message), text: 'Decline' }),
        );
      }
    }
    if (m.kind === 'investor' && m.ref) {
      actions.push(h('button', { class: 'btn btn-primary', onclick: () => this.pitch(m.ref!), text: 'Pitch them (2 focus)' }));
    }
    return h(
      'article',
      { class: `message kind-${m.kind}` },
      h('div', { class: 'message-head' }, h('h3', { text: m.subject }), h('div', { class: 'muted', text: `${m.from} · ${this.sim.dateLabel(m.month)}` })),
      h('div', { class: 'message-body' }, m.body.split('\n').map((line) => (line ? h('p', { text: line }) : null))),
      m.resolved ? h('div', { class: 'muted resolved-note', text: 'Resolved.' }) : null,
      h('div', { class: 'message-actions' }, actions),
    );
  }

  // ------------------------------------------------------------ investors

  private pitch(investorId: string): void {
    const result = this.sim.pitchInvestor(investorId);
    const tone = result.outcome === 'termSheet' ? 'good' : result.outcome === 'caught' ? 'devil' : 'bad';
    this.notify(result.message, tone);
    if (result.outcome === 'termSheet') {
      this.app = 'inbox';
      this.selectedMessage = this.sim.inbox[0]?.id ?? null;
      this.render();
    }
  }

  private investorsApp(): HTMLElement {
    const sim = this.sim;
    const target = sim.targetStage();
    const score = sim.scorePlayerDeck();
    const rigorLabel = (r: number) => (r < 0.2 ? 'Vibes only' : r < 0.45 ? 'Light' : r < 0.7 ? 'Thorough' : 'Forensic');
    return h(
      'div',
      { class: 'investors' },
      h('div', { class: 'app-header' },
        h('h3', { text: `Raising: ${STAGE_LABELS[target]}` }),
        h('span', { class: 'muted', text: `Deck score ${score.total}/100 · asking ${money(sim.deck.ask)}${score.inflation > 1.05 ? ' · 😈 numbers inflated' : ''}` }),
      ),
      h(
        'div',
        { class: 'investor-grid' },
        INVESTORS.map((inv) => {
          const fits = inv.stages.includes(target);
          const cooldown = sim.player.investorCooldowns[inv.id] ?? 0;
          const thesis = inv.sectors ? inv.sectors.map((s) => SECTOR_LABELS[s]).join(', ') : 'Anything';
          return h(
            'div',
            { class: `investor-card${fits ? '' : ' dim'}`, 'data-investor': inv.id },
            h('div', { class: 'investor-firm', text: inv.firm }),
            h('div', { class: 'muted', text: inv.partner }),
            h('p', { class: 'investor-blurb', text: inv.blurb }),
            h('dl', null,
              h('dt', { text: 'Stages' }), h('dd', { text: inv.stages.map((s) => STAGE_LABELS[s]).join(', ') }),
              h('dt', { text: 'Checks' }), h('dd', { text: `${money(inv.checkRange[0])} to ${money(inv.checkRange[1])}` }),
              h('dt', { text: 'Thesis' }), h('dd', { text: thesis }),
              h('dt', { text: 'Diligence' }), h('dd', { text: rigorLabel(inv.rigor) }),
            ),
            h('button', {
              class: 'btn btn-small btn-primary',
              disabled: !fits || cooldown > 0 || sim.focus < 2 || sim.over,
              onclick: () => this.pitch(inv.id),
              text: !fits ? 'Not your stage' : cooldown > 0 ? `Busy for ${cooldown} mo` : 'Pitch (2 focus)',
            }),
          );
        }),
      ),
    );
  }

  // ------------------------------------------------------------ dashboard

  private dashboardApp(): HTMLElement {
    const sim = this.sim;
    const p = sim.player;
    const act = (label: string, cost: string, fn: () => { ok: boolean; message: string }, id: string) =>
      h('button', {
        class: 'btn action-btn',
        id,
        disabled: sim.over,
        onclick: () => {
          const r = fn();
          this.notify(r.message, r.ok ? 'info' : 'bad');
        },
      }, h('strong', { text: label }), h('small', { text: cost }));

    const paperTrail = p.exposure.evidence < 3 ? 'None' : p.exposure.evidence < 15 ? 'Thin' : p.exposure.evidence < 35 ? 'Growing' : 'Thick';
    return h(
      'div',
      { class: 'dashboard' },
      h('section', { class: 'dash-card' },
        h('h3', { text: 'Metrics' }),
        h('table', { class: 'metrics-table' },
          h('tr', null, h('th'), h('th', { text: 'Actual' }), h('th', { text: 'Reported' })),
          h('tr', null, h('td', { text: 'MRR' }), h('td', { text: money(p.actual.mrr) }), h('td', { class: p.reported.mrr > p.actual.mrr ? 'inflated' : '', text: money(p.reported.mrr) })),
          h('tr', null, h('td', { text: 'Users' }), h('td', { text: num(p.actual.users) }), h('td', { class: p.reported.users > p.actual.users ? 'inflated' : '', text: num(p.reported.users) })),
          h('tr', null, h('td', { text: 'Growth' }), h('td', { text: pct(p.actual.growth, 1) }), h('td', { class: p.reported.growth > p.actual.growth + 0.001 ? 'inflated' : '', text: pct(p.reported.growth, 1) })),
        ),
        h('div', { class: 'kv-grid' },
          kv('Burn', `${money(sim.playerBurn())}/mo`),
          kv('Headcount', String(p.headcount)),
          kv('Valuation', p.valuation ? money(p.valuation) : 'Unpriced'),
          kv('Your stake', `${(p.founderOwnership * 100).toFixed(1)}%`),
        ),
        h('div', { class: 'bars' },
          bar('Product', p.productQuality),
          bar('Morale', p.morale),
          bar('Reputation', p.reputation),
          bar('Hype', p.hype),
        ),
      ),
      h('section', { class: 'dash-card' },
        h('h3', { text: `This month: ${sim.focus} focus left` }),
        h('div', { class: 'actions-grid' },
          act('Build', '1 focus · product quality', () => sim.actBuild(), 'act-build'),
          act('Grow', '1 focus · users & growth', () => sim.actGrow(), 'act-grow'),
          act('Network', '1 focus · reputation & hype', () => sim.actNetwork(), 'act-network'),
          act('Hire', '1 focus · +$15k/mo burn', () => sim.actHire(), 'act-hire'),
          act('Let go', '1 focus · morale hit', () => sim.actFire(), 'act-fire'),
        ),
      ),
      h('section', { class: 'dash-card devil-card' },
        h('h3', { text: '😈 The Other Books' }),
        h('div', { class: 'kv-grid' },
          kv('Exposure', LEVEL_LABELS[p.exposure.level]),
          kv('Paper trail', paperTrail),
        ),
        h('div', { class: 'bars' }, bar('Heat', p.exposure.heat, 'heat')),
        p.activeSchemes.length === 0
          ? h('p', { class: 'muted', text: 'No schemes running. The numbers are the numbers.' })
          : h('ul', { class: 'scheme-list' },
              p.activeSchemes.map((a) => {
                const s = getScheme(a.schemeId);
                return h('li', null,
                  h('div', null, h('strong', { text: s.name }), h('div', { class: 'muted', text: s.reality })),
                  h('button', { class: 'btn btn-small', onclick: () => this.notify(sim.stopScheme(s.id).message), text: 'Stop' }),
                );
              }),
            ),
        h('button', {
          class: 'btn btn-small',
          id: 'btn-come-clean',
          disabled: p.activeSchemes.length === 0 && p.exposure.evidence < 1,
          onclick: () => this.notify(sim.comeClean().message, 'bad'),
          text: 'Come clean (restate everything)',
        }),
      ),
    );

    function kv(k: string, v: string) {
      return h('div', { class: 'kv' }, h('span', { text: k }), h('strong', { text: v }));
    }
    function bar(label: string, value: number, cls = '') {
      return h('div', { class: 'bar-row' }, h('span', { text: label }), meter(value, 100, cls), h('span', { text: String(Math.round(value)) }));
    }
  }

  // ------------------------------------------------------------ news & list

  private newsApp(): HTMLElement {
    const sim = this.sim;
    if (sim.news.length === 0) return h('div', { class: 'empty', text: 'Nothing has happened yet. Give it a month.' });
    return h(
      'div',
      { class: 'news' },
      h('h3', { text: 'Valley News' }),
      h('ul', { class: 'news-list' },
        sim.news.slice(0, 60).map((n) =>
          h('li', { class: `news-item tone-${n.tone}` }, h('span', { class: 'news-date', text: sim.dateLabel(n.month) }), h('span', { text: n.headline })),
        ),
      ),
    );
  }

  private listApp(): HTMLElement {
    const sim = this.sim;
    const rows = sim.leaderboard();
    return h(
      'div',
      { class: 'the-list' },
      h('h3', { text: 'The Dream Valley 30' }),
      h('p', { class: 'muted', text: 'Ranked by valuation, revenue and cash. Updated monthly. Legal status not reflected until it is.' }),
      h('ol', { class: 'list-rows' },
        rows.map(({ founder, company }, i) =>
          h(
            'li',
            { class: `list-row stage-${company.stage}${founder.id === sim.config.founderId ? ' me' : ''}` },
            h('span', { class: 'rank', text: String(i + 1) }),
            avatar(founder, 34),
            h('div', { class: 'list-name' }, h('strong', { text: founder.name }), h('span', { class: 'muted', text: `${company.name} · ${SECTOR_LABELS[company.sector]}` })),
            h('span', { class: 'stage-pill', text: STAGE_LABELS[company.stage] }),
            h('span', { class: 'list-val', text: company.valuation ? money(company.valuation) : '—' }),
          ),
        ),
      ),
    );
  }
}

/** Who an NPC founder is and how they are doing, for the chat panel. */
export function founderStatusLine(sim: Simulation, founderId: string): string {
  const f = getFounder(founderId);
  const c = sim.companies.get(founderId)!;
  if (c.stage === 'indicted') return `${f.name} is not taking questions, on advice of counsel.`;
  if (c.stage === 'dead') return `${f.name} shut down ${c.name} and is "taking some time to reflect".`;
  const lead = c.rounds.length ? getInvestor(c.rounds[c.rounds.length - 1].investorId).firm : null;
  return `${c.name} is at ${STAGE_LABELS[c.stage]}${lead ? `, backed by ${lead}` : ''}. ${c.headcount} employees.`;
}
