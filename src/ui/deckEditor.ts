import { STAGE_LABELS } from '../core/types';
import { SLIDE_META, SLIDE_ORDER, type SlideKind } from '../sim/deck';
import type { Simulation } from '../sim/simulation';
import { clear, h, money, num, pct } from './dom';

/**
 * The pitch deck editor: ten slides on the left, the editor in the
 * middle, and a live score from a very tired partner on the right.
 *
 * The traction slide shows the real numbers from the dashboard right next
 * to the numbers you type. The gap between them is the first temptation.
 */
export function renderDeckEditor(sim: Simulation, onChange: () => void): HTMLElement {
  let current: SlideKind = 'title';
  const list = h('nav', { class: 'slide-list', 'aria-label': 'Slides' });
  const editor = h('section', { class: 'slide-editor' });
  const scorePanel = h('aside', { class: 'deck-score', id: 'deck-score' });

  const drawList = () => {
    clear(list);
    SLIDE_ORDER.forEach((kind, i) => {
      const filled = kind === 'title' ? sim.deck.tagline.trim().length > 0 : sim.deck.slides[kind].body.trim().length > 0;
      list.append(
        h(
          'button',
          {
            class: `slide-tab${kind === current ? ' active' : ''}${filled ? ' filled' : ''}`,
            'data-slide': kind,
            onclick: () => {
              current = kind;
              drawList();
              drawEditor();
            },
          },
          h('span', { class: 'slide-num', text: String(i + 1) }),
          SLIDE_META[kind].label,
        ),
      );
    });
  };

  const drawScore = () => {
    const score = sim.scorePlayerDeck();
    const target = sim.targetStage();
    clear(scorePanel);
    scorePanel.append(...[
      h('div', { class: 'score-total' }, h('span', { class: 'score-num', id: 'deck-total', text: String(score.total) }), h('span', { text: '/100' })),
      h('div', { class: 'muted', text: `Scored for a ${STAGE_LABELS[target]} raise` }),
      h(
        'div',
        { class: 'score-components' },
        Object.entries(score.components).map(([k, v]) =>
          h('div', { class: 'score-row' }, h('span', { text: k }), h('span', { class: 'meter' }, h('span', { class: 'meter-fill', style: `width:${v}%` })), h('span', { text: String(v) })),
        ),
      ),
      score.inflation > 1.05
        ? h('div', { class: 'inflation-warning', id: 'inflation-warning' }, h('strong', { text: `😈 Inflation ×${score.inflation.toFixed(2)}` }), h('span', { text: 'Your traction slide claims more than your dashboard shows.' }))
        : null,
      h('h4', { text: 'Partner notes' }),
      h('ul', { class: 'score-notes' }, score.notes.length ? score.notes.map((n) => h('li', { text: n })) : h('li', { text: 'No notes. Suspicious.' })),
    ].filter((el) => el !== null));
  };

  const changed = () => {
    sim.deck.version++;
    drawScore();
    drawList();
    onChange();
  };

  const textArea = (value: string, set: (v: string) => void, placeholder: string) => {
    const ta = h('textarea', { class: 'slide-text', id: 'slide-text', rows: 9, placeholder, spellcheck: 'true' }) as HTMLTextAreaElement;
    ta.value = value;
    ta.addEventListener('input', () => {
      set(ta.value);
      counter.textContent = `${ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0} words`;
      changed();
    });
    const counter = h('div', { class: 'word-count', text: `${value.trim() ? value.trim().split(/\s+/).length : 0} words` });
    return h('div', null, ta, counter);
  };

  const numberField = (label: string, id: string, value: number, set: (v: number) => void, step = 1, hint?: string) => {
    const input = h('input', { type: 'number', id, min: 0, step, value }) as HTMLInputElement;
    input.addEventListener('input', () => {
      const v = Number(input.value);
      if (Number.isFinite(v) && v >= 0) {
        set(v);
        changed();
      }
    });
    return h('label', { class: 'num-field' }, h('span', { text: label }), input, hint ? h('small', { class: 'muted', text: hint }) : null);
  };

  const drawEditor = () => {
    clear(editor);
    const meta = SLIDE_META[current];
    editor.append(h('h3', { text: meta.label }), h('p', { class: 'muted', text: meta.hint }));
    const deck = sim.deck;
    const actual = sim.player.actual;
    switch (current) {
      case 'title': {
        const name = h('input', { type: 'text', id: 'deck-company', value: deck.companyName, maxlength: 40 }) as HTMLInputElement;
        name.addEventListener('input', () => {
          deck.companyName = name.value;
          changed();
        });
        const tagline = h('input', { type: 'text', id: 'deck-tagline', value: deck.tagline, maxlength: 120 }) as HTMLInputElement;
        tagline.addEventListener('input', () => {
          deck.tagline = tagline.value;
          changed();
        });
        editor.append(h('label', { class: 'text-field' }, 'Company name', name), h('label', { class: 'text-field' }, 'Tagline', tagline));
        break;
      }
      case 'market':
        editor.append(
          numberField('Total addressable market ($)', 'deck-tam', deck.tam, (v) => (deck.tam = v), 100_000_000, 'Between $1B and $100B reads as ambitious but sane.'),
          textArea(deck.slides.market.body, (v) => (deck.slides.market.body = v), 'Who buys this, how many of them exist, and how you counted.'),
        );
        break;
      case 'traction': {
        const reported = deck.reported;
        editor.append(
          h('div', { class: 'traction-grid' },
            h('div', { class: 'traction-col' },
              h('h4', { text: 'Your slide says' }),
              numberField('MRR ($)', 'deck-mrr', reported.mrr, (v) => (reported.mrr = Math.round(v)), 100),
              numberField('Users', 'deck-users', reported.users, (v) => (reported.users = Math.round(v)), 10),
              numberField('Monthly growth (%)', 'deck-growth', Math.round(reported.growth * 100), (v) => (reported.growth = v / 100), 1),
            ),
            h('div', { class: 'traction-col truth' },
              h('h4', { text: 'Your dashboard says' }),
              h('div', { class: 'truth-row' }, h('span', { text: 'MRR' }), h('strong', { text: money(actual.mrr) })),
              h('div', { class: 'truth-row' }, h('span', { text: 'Users' }), h('strong', { text: num(actual.users) })),
              h('div', { class: 'truth-row' }, h('span', { text: 'Growth' }), h('strong', { text: pct(actual.growth, 1) })),
              h('button', {
                class: 'btn btn-small',
                id: 'btn-use-real',
                onclick: () => {
                  deck.reported = { ...actual };
                  changed();
                  drawEditor();
                },
                text: 'Use the real numbers',
              }),
            ),
          ),
          textArea(deck.slides.traction.body, (v) => (deck.slides.traction.body = v), 'The story behind the numbers.'),
        );
        break;
      }
      case 'ask':
        editor.append(
          numberField('Raising ($)', 'deck-ask', deck.ask, (v) => (deck.ask = v), 50_000, `Typical for ${STAGE_LABELS[sim.targetStage()]}: see partner notes.`),
          textArea(deck.slides.ask.body, (v) => (deck.slides.ask.body = v), 'What the money buys: hires, milestones, months of runway.'),
        );
        break;
      default:
        editor.append(textArea(deck.slides[current].body, (v) => (deck.slides[current].body = v), meta.hint));
    }
  };

  drawList();
  drawEditor();
  drawScore();
  return h('div', { class: 'deck-editor', id: 'deck-editor' }, list, editor, scorePanel);
}
