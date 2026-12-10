import type { FounderProfile } from '../core/types';
import { STAGE_LABELS } from '../core/types';
import type { Simulation } from '../sim/simulation';
import type { Landmark } from '../world/city';
import { TRAITS } from '../sim/founders';
import { avatar, h, money } from './dom';
import { founderStatusLine } from './laptop';

/**
 * Small in-world panels: visiting a landmark and chatting with another
 * founder on the street. These are hooks for future features (walk-in
 * pitch meetings at Sand Hill Row, demo day at The Accelerant, the trial
 * at the courthouse); for now they show who and what is there.
 */
export function openPanel(root: HTMLElement, content: HTMLElement, onClose: () => void): HTMLElement {
  const close = () => {
    panel.remove();
    onClose();
  };
  const panel = h(
    'div',
    { class: 'world-panel', id: 'world-panel', role: 'dialog' },
    h('button', { class: 'panel-close btn btn-ghost btn-small', onclick: close, text: '✕', title: 'Close (Esc)' }),
    content,
  );
  root.append(panel);
  return panel;
}

export function landmarkContent(sim: Simulation, lm: Landmark): HTMLElement {
  const parts: (HTMLElement | null)[] = [h('h2', { text: lm.name }), h('p', { class: 'muted', text: lm.subtitle })];
  const companies = [...sim.companies.values()];
  switch (lm.id) {
    case 'courthouse': {
      const indicted = sim.leaderboard().filter((r) => r.company.stage === 'indicted');
      parts.push(
        h('p', { text: indicted.length ? 'On the docket this term:' : 'The docket is empty. For now.' }),
        h('ul', { class: 'panel-list' }, indicted.map((r) => h('li', null, avatar(r.founder, 28), `${r.founder.name}, ${r.company.name}`))),
      );
      break;
    }
    case 'sandHill': {
      const funded = companies.filter((c) => c.rounds.length > 0).length;
      const raised = companies.reduce((s, c) => s + c.rounds.reduce((a, r) => a + r.amount, 0), 0);
      parts.push(
        h('p', { text: `${funded} of the 30 founders have raised money, ${money(raised)} in total.` }),
        h('p', { class: 'muted', text: 'Walk-in partner meetings are coming in a future update. Pitch from your laptop for now.' }),
      );
      break;
    }
    case 'accelerant':
      parts.push(
        h('p', { text: 'The Accelerant writes a standard $500k check for 7%. Apply from the Sand Hill app on your laptop while you are pre-seed.' }),
        h('p', { class: 'muted', text: 'Demo Day is coming in a future update.' }),
      );
      break;
    case 'coffee': {
      const dead = companies.filter((c) => c.stage === 'dead').length;
      parts.push(
        h('p', { text: dead ? `${dead} former founders are here, "between things".` : 'Every table has a laptop and a founder pretending not to eavesdrop.' }),
        h('p', { class: 'muted', text: 'Overheard: "We are basically profitable if you exclude costs."' }),
      );
      break;
    }
    case 'unicornTower': {
      const unicorns = companies.filter((c) => c.valuation >= 1e9);
      parts.push(h('p', { text: unicorns.length ? `${unicorns.length} companies from your class can afford a floor here.` : 'No one from your class can afford the lobby yet.' }));
      break;
    }
    case 'campus':
      parts.push(h('p', { text: 'Dream Valley University. Most of your class enrolled. Fewer graduated.' }));
      break;
    case 'bridge':
      parts.push(h('p', { text: 'The way in. Or out.' }));
      break;
    default:
      break;
  }
  return h('div', { class: 'panel-body' }, parts);
}

export function founderChatContent(sim: Simulation, founder: FounderProfile): HTMLElement {
  const c = sim.companies.get(founder.id)!;
  return h(
    'div',
    { class: 'panel-body chat' },
    h('div', { class: 'detail-head' }, avatar(founder, 72), h('div', null,
      h('h2', { text: founder.name }),
      h('div', { class: 'muted', text: `${founder.archetype} · ${founder.startupName}` }),
      h('span', { class: 'stage-pill', text: STAGE_LABELS[c.stage] }),
    )),
    h('blockquote', { text: `"${founder.quote}"` }),
    h('p', { text: founderStatusLine(sim, founder.id) }),
    h('p', { class: 'muted', text: `Known for: ${TRAITS[founder.trait].label}.` }),
  );
}
