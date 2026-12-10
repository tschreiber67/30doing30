import { STAGE_LABELS } from '../core/types';
import type { Simulation } from '../sim/simulation';
import { LEVEL_LABELS } from '../sim/exposure';
import type { FlyoverCaption } from '../world/flyover';
import type { Interaction, World, WorldMode } from '../world/world';
import { h, money } from './dom';

/**
 * The in-world overlay: company vitals, the devil's exposure meter, the
 * clock, interaction prompts, flyover captions and the perf readout.
 * Updated a few times a second rather than every frame.
 */
export class Hud {
  readonly el: HTMLElement;
  private vitals: HTMLElement;
  private exposure: HTMLElement;
  private clock: HTMLElement;
  private prompt: HTMLElement;
  private caption: HTMLElement;
  private captionTitle: HTMLElement;
  private captionSub: HTMLElement;
  private skipHint: HTMLElement;
  private controls: HTMLElement;
  private perf: HTMLElement;
  private progress: HTMLElement;
  private perfVisible = false;
  private lastText = '';

  constructor(parent: HTMLElement) {
    this.vitals = h('div', { class: 'hud-vitals', id: 'hud-vitals' });
    this.exposure = h('div', { class: 'hud-exposure', id: 'hud-exposure' });
    this.clock = h('div', { class: 'hud-clock' });
    this.prompt = h('div', { class: 'hud-prompt', id: 'hud-prompt' });
    this.captionTitle = h('div', { class: 'caption-title' });
    this.captionSub = h('div', { class: 'caption-sub' });
    this.progress = h('div', { class: 'caption-progress' });
    this.caption = h('div', { class: 'flyover-caption' }, this.captionTitle, this.captionSub);
    this.skipHint = h('div', { class: 'skip-hint', text: 'Press Space to skip' });
    this.controls = h('div', { class: 'hud-controls', text: 'WASD walk · Shift sprint · drag to look · E interact · Esc close' });
    this.perf = h('div', { class: 'hud-perf', id: 'hud-perf' });
    this.el = h(
      'div',
      { class: 'hud', id: 'hud' },
      h('div', { class: 'letterbox letterbox-top' }),
      h('div', { class: 'letterbox letterbox-bottom' }, this.progress),
      h('div', { class: 'hud-top' }, this.vitals, h('div', { class: 'hud-right' }, this.clock, this.exposure)),
      this.caption,
      this.skipHint,
      this.prompt,
      this.controls,
      this.perf,
    );
    parent.append(this.el);
  }

  setMode(mode: WorldMode): void {
    this.el.dataset.mode = mode;
  }

  showCaption(c: FlyoverCaption): void {
    this.captionTitle.textContent = c.title;
    this.captionSub.textContent = c.subtitle;
    this.caption.classList.toggle('visible', c.title.length > 0);
    // Restart the fade-in animation.
    this.caption.classList.remove('animate');
    void this.caption.offsetWidth;
    this.caption.classList.add('animate');
  }

  togglePerf(): void {
    this.perfVisible = !this.perfVisible;
    this.perf.classList.toggle('visible', this.perfVisible);
  }

  update(sim: Simulation, world: World, interaction: Interaction | null): void {
    this.progress.style.width = `${world.flyoverProgress * 100}%`;
    this.prompt.textContent = interaction ? `[E] ${interaction.label}` : '';
    this.prompt.classList.toggle('visible', !!interaction);
    this.clock.textContent = `${sim.dateLabel()} · ${world.clockLabel()}`;

    const p = sim.player;
    const runway = sim.playerRunway();
    const text = [
      p.name,
      STAGE_LABELS[p.stage],
      money(p.cash),
      Number.isFinite(runway) ? `${runway.toFixed(1)} mo` : '∞',
      `${sim.focus}/${sim.focusPerMonth()}`,
      p.exposure.level,
      Math.round(p.exposure.heat),
      sim.unreadCount(),
    ].join('|');
    if (text !== this.lastText) {
      this.lastText = text;
      this.vitals.replaceChildren(
        h('div', { class: 'vital-company' }, h('strong', { text: p.name }), h('span', { class: 'stage-pill', text: STAGE_LABELS[p.stage] })),
        h('div', { class: 'vital-row' },
          vital('Cash', money(p.cash), p.cash < 20_000 ? 'bad' : ''),
          vital('Runway', Number.isFinite(runway) ? `${runway.toFixed(1)} mo` : 'Default alive', runway < 4 ? 'bad' : ''),
          vital('Focus', `${sim.focus}/${sim.focusPerMonth()}`, sim.focus === 0 ? 'warn' : ''),
          vital('Inbox', String(sim.unreadCount()), sim.unreadCount() > 0 ? 'warn' : ''),
        ),
      );
      const heat = p.exposure.heat;
      this.exposure.replaceChildren(
        h('span', { class: 'devil', text: heat > 45 ? '😈' : heat > 10 ? '🙂' : '😇', 'aria-hidden': 'true' }),
        h('div', null,
          h('div', { class: 'exposure-label', text: `Exposure: ${LEVEL_LABELS[p.exposure.level]}` }),
          h('span', { class: 'meter meter-heat' }, h('span', { class: 'meter-fill', style: `width:${heat}%` })),
        ),
      );
      this.exposure.dataset.level = p.exposure.level;
    }

    if (this.perfVisible) {
      const info = world.renderer.info.render;
      this.perf.textContent =
        `${world.fps.fps.toFixed(0)} fps · ${world.quality.tier} · ${info.calls} draws · ${(info.triangles / 1000).toFixed(0)}k tris\n` +
        `${world.gpu.software ? 'software' : 'gpu'}: ${world.gpu.renderer.slice(0, 60)}`;
    }
  }

  dispose(): void {
    this.el.remove();
  }
}

function vital(label: string, value: string, tone: string): HTMLElement {
  return h('div', { class: `vital ${tone}` }, h('span', { class: 'vital-label', text: label }), h('span', { class: 'vital-value', text: value }));
}
