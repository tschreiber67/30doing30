import type { Difficulty, EraId, GraphicsSetting, TemptationSetting } from '../core/types';
import { SECTOR_LABELS, STAGE_LABELS } from '../core/types';
import { DIFFICULTIES, ERAS, TEMPTATION_SETTINGS } from '../sim/eras';
import { FOUNDERS, TRAITS, getFounder } from '../sim/founders';
import type { SaveSummary } from '../core/save';
import type { Simulation } from '../sim/simulation';
import { avatar, clear, h, money, statBars } from './dom';

/**
 * Menu screens: title, new session setup, character select, game over.
 * Each function renders into the given root and calls back with the
 * player's choice; the game layer owns the flow between them.
 */

export function renderTitle(
  root: HTMLElement,
  save: SaveSummary | null,
  actions: { onNew: () => void; onContinue: () => void; onAbout: () => void },
): void {
  clear(root);
  const saved = save ? getFounder(save.founderId) : null;
  root.append(
    h(
      'div',
      { class: 'screen title-screen' },
      h(
        'div',
        { class: 'title-block' },
        h('div', { class: 'title-kicker', text: 'A STARTUP SATIRE SIM' }),
        h('h1', { class: 'title-main' }, h('span', { class: 'title-30', text: '30' }), 'DOING', h('span', { class: 'title-30', text: '30' })),
        h('div', { class: 'title-sub', text: 'DREAM VALLEY' }),
        h('p', { class: 'title-tagline', text: 'Every founder has a dream. Not every founder makes bail.' }),
      ),
      h(
        'div',
        { class: 'menu' },
        h('button', { class: 'btn btn-primary', id: 'btn-new', onclick: actions.onNew, text: 'New Game' }),
        saved && save
          ? h('button', {
              class: 'btn',
              id: 'btn-continue',
              onclick: actions.onContinue,
              text: `Continue: ${saved.name} (month ${save.month + 1})`,
            })
          : null,
        h('button', { class: 'btn btn-ghost', id: 'btn-about', onclick: actions.onAbout, text: 'How to Play' }),
      ),
      h('div', { class: 'title-footer', text: 'All founders, companies and investors are fictional. The temptations are not.' }),
    ),
  );
}

export function renderAbout(root: HTMLElement, onBack: () => void): void {
  clear(root);
  root.append(
    h(
      'div',
      { class: 'screen about-screen' },
      h('h2', { text: 'How to Play' }),
      h(
        'div',
        { class: 'about-grid' },
        h(
          'section',
          null,
          h('h3', { text: 'The loop' }),
          h('p', { text: 'You begin seated at your laptop in a garage. Write a pitch deck, pitch investors, sign term sheets, hire, build, grow. Each month you have a handful of focus points. When they are spent, end the month and the whole valley moves forward.' }),
          h('h3', { text: 'The devil' }),
          h('p', { text: 'An unknown number will call with shortcuts: round up the revenue, buy a waitlist, put humans behind the AI. They work. They also leave a paper trail that whistleblowers, journalists, short sellers and regulators can find. Exposure rises from Whispers to Investigation, and investigations end in indictments.' }),
          h('h3', { text: 'The class' }),
          h('p', { text: 'The other 29 founders play by the same rules, with their own personalities and their own hidden weakness for temptation. Check The List to see who is winning, who folded, and who is on the courthouse steps.' }),
        ),
        h(
          'section',
          null,
          h('h3', { text: 'Controls' }),
          h(
            'table',
            { class: 'controls' },
            [
              ['W A S D', 'Walk'],
              ['Shift', 'Sprint'],
              ['Mouse drag', 'Orbit camera'],
              ['Wheel', 'Zoom'],
              ['Q / Z', 'Rotate camera'],
              ['E', 'Interact / open laptop'],
              ['Space', 'Stand up from the desk / skip intro'],
              ['Esc', 'Close laptop or panel'],
              ['F3', 'Toggle performance overlay'],
            ].map(([k, v]) => h('tr', null, h('td', null, h('kbd', { text: k })), h('td', { text: v }))),
          ),
        ),
      ),
      h('button', { class: 'btn', onclick: onBack, text: 'Back' }),
    ),
  );
}

export interface SessionChoices {
  seed: string;
  era: EraId;
  difficulty: Difficulty;
  temptation: TemptationSetting;
  graphics: GraphicsSetting;
  playIntro: boolean;
}

export function randomSeed(): string {
  const words = ['unicorn', 'runway', 'pivot', 'moat', 'flywheel', 'burn', 'vesting', 'cliff', 'demo', 'bridge'];
  return `${words[Math.floor(Math.random() * words.length)]}-${Math.floor(Math.random() * 9000 + 1000)}`;
}

export function renderNewSession(
  root: HTMLElement,
  initial: SessionChoices,
  actions: { onNext: (c: SessionChoices) => void; onBack: () => void },
): void {
  clear(root);
  const choices = { ...initial };

  const optionCards = <T extends string>(
    name: string,
    entries: [T, { label: string; description: string }][],
    current: T,
    set: (v: T) => void,
  ) => {
    const wrap = h('div', { class: 'option-cards', role: 'radiogroup', 'data-group': name });
    const draw = (selected: T) => {
      clear(wrap);
      for (const [id, info] of entries) {
        wrap.append(
          h(
            'button',
            {
              class: `option-card${id === selected ? ' selected' : ''}`,
              role: 'radio',
              'aria-checked': String(id === selected),
              'data-value': id,
              onclick: () => {
                set(id);
                draw(id);
              },
            },
            h('strong', { text: info.label }),
            h('span', { text: info.description }),
          ),
        );
      }
    };
    draw(current);
    return wrap;
  };

  const seedInput = h('input', { id: 'seed-input', type: 'text', value: choices.seed, maxlength: 40, spellcheck: 'false' }) as HTMLInputElement;
  seedInput.addEventListener('input', () => (choices.seed = seedInput.value.trim() || 'dream'));
  const graphics = h(
    'select',
    { id: 'graphics-select' },
    (['auto', 'low', 'medium', 'high'] as GraphicsSetting[]).map((g) =>
      h('option', { value: g, selected: g === choices.graphics, text: g === 'auto' ? 'Auto-detect' : g[0].toUpperCase() + g.slice(1) }),
    ),
  ) as HTMLSelectElement;
  graphics.addEventListener('change', () => (choices.graphics = graphics.value as GraphicsSetting));
  const intro = h('input', { id: 'intro-toggle', type: 'checkbox', checked: choices.playIntro }) as HTMLInputElement;
  intro.addEventListener('change', () => (choices.playIntro = intro.checked));

  root.append(
    h(
      'div',
      { class: 'screen setup-screen' },
      h('h2', { text: 'New Session' }),
      h('h3', { text: 'Era' }),
      optionCards(
        'era',
        (Object.keys(ERAS) as EraId[]).map((id) => [id, { label: `${ERAS[id].name} (${ERAS[id].startYear})`, description: ERAS[id].tagline }]),
        choices.era,
        (v) => (choices.era = v),
      ),
      h('h3', { text: 'Difficulty' }),
      optionCards('difficulty', Object.entries(DIFFICULTIES) as [Difficulty, (typeof DIFFICULTIES)[Difficulty]][], choices.difficulty, (v) => (choices.difficulty = v)),
      h('h3', { text: 'Temptation' }),
      optionCards(
        'temptation',
        Object.entries(TEMPTATION_SETTINGS) as [TemptationSetting, (typeof TEMPTATION_SETTINGS)[TemptationSetting]][],
        choices.temptation,
        (v) => (choices.temptation = v),
      ),
      h(
        'div',
        { class: 'setup-row' },
        h('label', null, 'World seed ', seedInput),
        h('button', { class: 'btn btn-small', onclick: () => { seedInput.value = choices.seed = randomSeed(); }, text: 'Shuffle' }),
        h('label', null, 'Graphics ', graphics),
        h('label', { class: 'check' }, intro, ' Play the flyover intro'),
      ),
      h(
        'div',
        { class: 'screen-actions' },
        h('button', { class: 'btn btn-ghost', onclick: actions.onBack, text: 'Back' }),
        h('button', { class: 'btn btn-primary', id: 'btn-to-founders', onclick: () => actions.onNext(choices), text: 'Choose Your Founder' }),
      ),
    ),
  );
}

export function renderCharacterSelect(
  root: HTMLElement,
  actions: { onPick: (founderId: string) => void; onBack: () => void },
): void {
  clear(root);
  let selected = FOUNDERS[0].id;
  const detail = h('aside', { class: 'founder-detail' });
  const grid = h('div', { class: 'founder-grid', role: 'listbox', 'aria-label': 'Founders' });

  const drawDetail = () => {
    const f = getFounder(selected);
    clear(detail);
    detail.append(
      h('div', { class: 'detail-head' }, avatar(f, 96), h('div', null,
        h('h2', { text: f.name }),
        h('div', { class: 'muted', text: `${f.age} · ${f.pronoun === 'they' ? 'they/them' : f.pronoun === 'she' ? 'she/her' : 'he/him'} · ${f.hometown}` }),
        h('div', { class: 'archetype', text: f.archetype }),
      )),
      h('div', { class: 'startup-card' },
        h('div', { class: 'startup-name', text: f.startupName }),
        h('div', { class: 'sector-tag', text: SECTOR_LABELS[f.sector] }),
        h('p', { text: f.oneLiner }),
      ),
      statBars(f.stats),
      h('div', { class: 'trait' }, h('strong', { text: TRAITS[f.trait].label }), h('span', { text: TRAITS[f.trait].description })),
      h('p', { class: 'bio', text: f.background }),
      h('p', { class: 'bio', text: f.bio }),
      h('blockquote', { text: `"${f.quote}"` }),
      h('button', { class: 'btn btn-primary btn-wide', id: 'btn-start', onclick: () => actions.onPick(selected), text: `Start as ${f.name.split(' ')[0]}` }),
    );
  };

  for (const f of FOUNDERS) {
    const card = h(
      'button',
      {
        class: `founder-card${f.id === selected ? ' selected' : ''}`,
        role: 'option',
        'data-founder': f.id,
        onclick: () => {
          selected = f.id;
          grid.querySelectorAll('.founder-card').forEach((c) => c.classList.toggle('selected', (c as HTMLElement).dataset.founder === f.id));
          drawDetail();
        },
        ondblclick: () => actions.onPick(f.id),
      },
      avatar(f, 56),
      h('div', { class: 'card-name', text: f.name }),
      h('div', { class: 'card-startup', text: f.startupName }),
    );
    grid.append(card);
  }
  drawDetail();

  root.append(
    h(
      'div',
      { class: 'screen select-screen' },
      h('div', { class: 'select-header' },
        h('button', { class: 'btn btn-ghost', onclick: actions.onBack, text: 'Back' }),
        h('h2', { text: 'The Dream Valley Class' }),
        h('span', { class: 'muted', text: '30 founders. Pick one. Everyone else becomes your competition.' }),
      ),
      h('div', { class: 'select-body' }, grid, detail),
    ),
  );
}

export function renderGameOver(
  root: HTMLElement,
  sim: Simulation,
  outcome: { outcome: string; reason: string },
  actions: { onSpectate: () => void; onNewGame: () => void },
): void {
  const p = sim.player;
  const titles: Record<string, string> = {
    dead: 'SHUT DOWN',
    indicted: 'INDICTED',
    ipo: 'YOU RANG THE BELL',
    acquired: 'ACQUIRED',
  };
  const overlay = h(
    'div',
    { class: `gameover gameover-${outcome.outcome}`, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'gameover-card' },
      h('div', { class: 'gameover-title', text: titles[outcome.outcome] ?? 'GAME OVER' }),
      h('p', { class: 'gameover-reason', text: outcome.reason }),
      h('div', { class: 'gameover-stats' },
        stat('Company', p.name),
        stat('Final stage', STAGE_LABELS[p.stage]),
        stat('Months', String(p.monthsAlive)),
        stat('Raised', money(p.rounds.reduce((s, r) => s + r.amount, 0))),
        stat('Peak valuation', money(p.valuation)),
        stat('Your stake', `${(p.founderOwnership * 100).toFixed(1)}%`),
      ),
      h('div', { class: 'screen-actions' },
        h('button', { class: 'btn', onclick: () => { overlay.remove(); actions.onSpectate(); }, text: 'Watch the rest of the class' }),
        h('button', { class: 'btn btn-primary', onclick: actions.onNewGame, text: 'New Game' }),
      ),
    ),
  );
  root.append(overlay);

  function stat(label: string, value: string) {
    return h('div', { class: 'gstat' }, h('span', { text: label }), h('strong', { text: value }));
  }
}
