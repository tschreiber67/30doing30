import type { SessionConfig } from '../core/types';
import { FOUNDERS, getFounder } from '../sim/founders';
import { Simulation } from '../sim/simulation';
import { type KeyValueStore, deleteSave, loadGame, peekSave, saveGame } from '../core/save';
import { STAGE_LABELS } from '../core/types';
import { World, type Interaction } from '../world/world';
import { Hud } from '../ui/hud';
import { Laptop } from '../ui/laptop';
import { founderChatContent, landmarkContent, openPanel } from '../ui/panels';
import {
  type SessionChoices,
  randomSeed,
  renderAbout,
  renderCharacterSelect,
  renderGameOver,
  renderNewSession,
  renderTitle,
} from '../ui/screens';
import { clear, money, toast } from '../ui/dom';
import { Input } from './input';

/**
 * Top-level game flow:
 *
 *   title -> new session -> character select -> flyover -> seated at laptop
 *                                                  ^            |  ^
 *                                                  |   explore <-+  |
 *                                                  +-- (laptop) ----+
 *
 * The Game owns the Simulation (rules), the World (3D) and the UI, and
 * moves data between them. Neither the sim nor the world imports the UI.
 */
export type GamePhase = 'title' | 'about' | 'setup' | 'select' | 'playing';

export class Game {
  phase: GamePhase = 'title';
  sim: Simulation | null = null;
  world: World | null = null;
  private hud: Hud | null = null;
  private laptop: Laptop | null = null;
  private input: Input;
  private panel: HTMLElement | null = null;
  private interaction: Interaction | null = null;
  private raf = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private choices: SessionChoices = {
    seed: randomSeed(),
    era: 'aiRush',
    difficulty: 'normal',
    temptation: 'normal',
    graphics: 'auto',
    playIntro: true,
  };

  constructor(
    private readonly worldRoot: HTMLElement,
    private readonly uiRoot: HTMLElement,
    private readonly store: KeyValueStore,
  ) {
    this.input = new Input(worldRoot);
    window.addEventListener('beforeunload', () => this.autosave());
  }

  // ---------------------------------------------------------------- menus

  showTitle(): void {
    this.teardown();
    this.phase = 'title';
    renderTitle(this.uiRoot, peekSave(this.store), {
      onNew: () => this.showSetup(),
      onContinue: () => this.continueGame(),
      onAbout: () => {
        this.phase = 'about';
        renderAbout(this.uiRoot, () => this.showTitle());
      },
    });
  }

  showSetup(): void {
    this.phase = 'setup';
    renderNewSession(this.uiRoot, this.choices, {
      onBack: () => this.showTitle(),
      onNext: (c) => {
        this.choices = c;
        this.showSelect();
      },
    });
  }

  showSelect(): void {
    this.phase = 'select';
    renderCharacterSelect(this.uiRoot, {
      onBack: () => this.showSetup(),
      onPick: (founderId) => this.startGame({ ...this.choices, founderId }),
    });
  }

  // ---------------------------------------------------------------- sessions

  startGame(config: SessionConfig): void {
    deleteSave(this.store);
    const sim = Simulation.create(config);
    this.enterWorld(sim, config.playIntro);
  }

  continueGame(): void {
    const sim = loadGame(this.store);
    if (!sim) {
      toast(this.uiRoot, 'That save could not be loaded.', 'bad');
      this.showTitle();
      return;
    }
    this.enterWorld(sim, false);
  }

  private enterWorld(sim: Simulation, playIntro: boolean): void {
    this.teardown();
    clear(this.uiRoot);
    this.phase = 'playing';
    this.sim = sim;
    const founder = sim.playerFounder;
    const others = FOUNDERS.filter((f) => f.id !== founder.id);
    this.world = new World(this.worldRoot, sim.config.seed, sim.config.graphics, founder, others);
    this.hud = new Hud(this.uiRoot);
    this.laptop = new Laptop(this.uiRoot, sim, {
      onClose: () => {
        this.input.enabled = true;
        this.refreshScreen();
      },
      onEndMonth: () => this.endMonth(),
      onDeckChanged: () => this.refreshScreen(),
    });
    sim.events.on('gameOver', (o) => {
      this.autosave();
      renderGameOver(this.uiRoot, sim, o, {
        onSpectate: () => toast(this.uiRoot, 'Spectating. End months from the laptop to watch the class play out.'),
        onNewGame: () => {
          deleteSave(this.store);
          this.showTitle();
        },
      });
    });
    sim.events.on('inbox', (m) => {
      if (m.kind === 'temptation') toast(this.uiRoot, `📞 Unknown Number: "${m.subject}"`, 'devil', 5000);
      else if (m.kind === 'termSheet') toast(this.uiRoot, `📝 ${m.subject}`, 'good', 5000);
    });

    this.refreshScreen();
    if (playIntro) {
      this.world.startFlyover(founder.name);
    } else {
      toast(this.uiRoot, `Welcome back, ${founder.name.split(' ')[0]}. ${sim.dateLabel()}.`);
    }
    this.hud.setMode(this.world.mode);
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private endMonth(): void {
    const sim = this.sim!;
    const before = sim.player.cash;
    const unreadBefore = sim.unreadCount();
    sim.endMonth();
    this.autosave();
    const delta = sim.player.cash - before;
    const newMail = sim.unreadCount() - unreadBefore;
    toast(
      this.uiRoot,
      `${sim.dateLabel()}: cash ${delta >= 0 ? '+' : ''}${money(delta)}, ${STAGE_LABELS[sim.player.stage]}${newMail > 0 ? `, ${newMail} new message${newMail > 1 ? 's' : ''}` : ''}.`,
      'info',
    );
    this.refreshScreen();
  }

  /** Update the laptop's screen in the garage to mirror the deck. */
  private refreshScreen(): void {
    if (!this.sim || !this.world) return;
    const score = this.sim.scorePlayerDeck();
    this.world.garage.setScreen([this.sim.deck.companyName || 'UNTITLED', `Deck score ${score.total}`, this.sim.dateLabel()]);
  }

  autosave(): void {
    if (this.sim) saveGame(this.store, this.sim);
  }

  // ---------------------------------------------------------------- loop

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const world = this.world;
    const sim = this.sim;
    const hud = this.hud;
    if (!world || !sim || !hud) return;

    this.handleKeys();
    const result = world.update(dt, this.input, sim.companies);
    if (result.caption) hud.showCaption(result.caption);
    if (result.flyoverDone) this.onFlyoverDone();
    this.interaction = this.laptop?.isOpen || this.panel ? null : result.interaction;
    hud.setMode(world.mode);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.2;
      hud.update(sim, world, this.interaction);
    }
    world.render();
    this.input.endFrame();
  };

  private onFlyoverDone(): void {
    this.hud?.showCaption({ title: '', subtitle: '' });
    toast(this.uiRoot, 'Press E to open your laptop and start your pitch deck.', 'info', 6000);
  }

  private handleKeys(): void {
    const world = this.world!;
    if (this.input.wasPressed('F3')) this.hud?.togglePerf();

    if (world.mode === 'flyover') {
      if (this.input.wasPressed('Space') || this.input.wasPressed('Escape') || this.input.wasPressed('Enter')) {
        world.skipFlyover();
        this.onFlyoverDone();
      }
      return;
    }
    if (this.panel) {
      if (this.input.wasPressed('Escape') || this.input.wasPressed('KeyE')) this.closePanel();
      return;
    }
    if (world.mode === 'seated') {
      if (this.input.wasPressed('Space') || this.input.wasPressed('KeyW')) {
        world.stand();
        return;
      }
    }
    if (this.input.wasPressed('KeyE') && this.interaction) this.interact(this.interaction);
  }

  private interact(i: Interaction): void {
    const sim = this.sim!;
    switch (i.kind) {
      case 'laptop':
        this.openLaptop();
        break;
      case 'sit':
        this.world!.sit();
        break;
      case 'landmark':
        this.panel = openPanel(this.uiRoot, landmarkContent(sim, i.landmark), () => (this.panel = null));
        break;
      case 'npc':
        this.world!.npcs.faceToward(i.founder.id, this.world!.player.position);
        this.panel = openPanel(this.uiRoot, founderChatContent(sim, i.founder), () => (this.panel = null));
        break;
    }
  }

  private closePanel(): void {
    this.panel?.remove();
    this.panel = null;
  }

  openLaptop(): void {
    if (!this.laptop || !this.world) return;
    if (this.world.mode !== 'seated') this.world.sit();
    this.input.enabled = false;
    this.laptop.open();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.laptop?.isOpen) {
        e.preventDefault();
        this.laptop.close();
      }
      if (!this.laptop?.isOpen) window.removeEventListener('keydown', onKey);
    };
    window.addEventListener('keydown', onKey);
  }

  private teardown(): void {
    cancelAnimationFrame(this.raf);
    this.laptop?.close();
    this.laptop = null;
    this.hud?.dispose();
    this.hud = null;
    this.world?.dispose();
    this.world = null;
    this.sim?.events.clear();
    this.sim = null;
    this.panel = null;
    this.input.enabled = true;
  }

  /** Debug hook: stand up and jump to a landmark's entrance. */
  debugTeleport(landmarkId: string): boolean {
    const world = this.world;
    if (!world) return false;
    const lm = Object.values(world.city.landmarks).find((l) => l.id === landmarkId);
    if (!lm) return false;
    if (world.mode !== 'explore') world.stand();
    // Stand a few meters out from the entrance, facing the building.
    const away = lm.entrance.clone().sub(lm.focus).setY(0).normalize();
    const at = lm.entrance.clone().addScaledVector(away, 3);
    world.player.standUp(at, Math.atan2(-away.x, -away.z));
    return true;
  }

  /** Debug and test hooks (exposed on window.__dv). */
  debugState() {
    return {
      phase: this.phase,
      mode: this.world?.mode ?? null,
      founder: this.sim ? getFounder(this.sim.config.founderId).name : null,
      month: this.sim?.month ?? null,
      laptopOpen: this.laptop?.isOpen ?? false,
      fps: this.world?.fps.fps ?? 0,
      quality: this.world?.quality.tier ?? null,
      npcs: this.world?.npcs.count ?? 0,
    };
  }
}
