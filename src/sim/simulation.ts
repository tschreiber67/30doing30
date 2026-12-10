import type {
  CompanyState,
  FounderProfile,
  InboxMessage,
  NewsItem,
  SessionConfig,
  TermSheet,
} from '../core/types';
import { isTerminalStage, STAGE_LABELS } from '../core/types';
import { EventBus } from '../core/events';
import { Rng, clamp } from '../core/rng';
import { FOUNDERS, getFounder } from './founders';
import { DIFFICULTIES, ERAS, TEMPTATION_SETTINGS, type Era } from './eras';
import { type MonthEffort, checkMilestones, createCompany, monthlyBurn, nextStage, runwayMonths, tickCompany } from './company';
import { type Deck, type DeckScore, computeInflation, createDeck, scoreDeck } from './deck';
import { type ExposureEvent, LEVEL_LABELS, comeClean, tickExposure } from './exposure';
import { type PitchResult, INVESTORS, acceptTermSheet, fmtMoney, getInvestor, investorFits, pitch } from './funding';
import { decideNpcMonth, focusFor } from './ai';
import { deathHeadline, flavorHeadline, milestoneHeadline, raiseHeadline, scandalHeadline } from './news';
import { applySchemes, getScheme, rollOffer } from './temptation';

/**
 * The world simulation: 30 companies, one calendar, one devil.
 * Pure TypeScript, no DOM, deterministic for a given seed and sequence of
 * player actions.
 */

export interface SimEvents {
  monthEnded: { month: number };
  news: NewsItem;
  inbox: InboxMessage;
  changed: Record<string, never>;
  gameOver: { outcome: string; reason: string };
}

// 2: founder ids became given-name slugs when names moved to the sample generator.
export const SAVE_VERSION = 2;
export const EPILOGUE_MONTH = 36;

export interface SimSnapshot {
  version: number;
  config: SessionConfig;
  month: number;
  rngState: number;
  companies: CompanyState[];
  deck: Deck;
  news: NewsItem[];
  inbox: InboxMessage[];
  termSheets: TermSheet[];
  focus: number;
  effort: MonthEffort;
  messageCounter: number;
  over: boolean;
}

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

export class Simulation {
  readonly events = new EventBus<SimEvents>();
  readonly config: SessionConfig;
  readonly era: Era;
  month = 0;
  companies = new Map<string, CompanyState>();
  deck: Deck;
  news: NewsItem[] = [];
  inbox: InboxMessage[] = [];
  termSheets: TermSheet[] = [];
  focus: number;
  effort: MonthEffort = { build: 0, grow: 0 };
  over = false;
  private rng: Rng;
  private messageCounter = 0;

  private constructor(config: SessionConfig) {
    this.config = config;
    this.era = ERAS[config.era];
    this.rng = new Rng(`dream-valley:${config.seed}`);
    this.deck = createDeck(getFounder(config.founderId));
    this.focus = 0;
  }

  static create(config: SessionConfig): Simulation {
    const sim = new Simulation(config);
    const diff = DIFFICULTIES[config.difficulty];
    for (const founder of FOUNDERS) {
      const cashJitter = founder.id === config.founderId ? 1 : 0.6 + sim.rng.next() * 0.9;
      sim.companies.set(founder.id, createCompany(founder, Math.round(diff.startingCash * cashJitter)));
    }
    sim.focus = sim.focusPerMonth();
    sim.sendMessage({
      from: 'Dream Valley Founders Club',
      subject: `Welcome to Dream Valley, ${sim.playerFounder.name.split(' ')[0]}`,
      kind: 'system',
      body:
        `You are one of 30 founders, all under thirty, who arrived in Dream Valley this month. ` +
        `Write your pitch deck, find your first investors, and build something real. ` +
        `Or something that looks real. Nobody checks at pre-seed. Mostly.\n\n` +
        `Each month you get ${sim.focus} focus points. Building and growing cost 1, pitching an investor costs 2. ` +
        `When you are out of focus, end the month.`,
    });
    for (const inv of INVESTORS.filter((i) => i.stages.includes('preSeed'))) {
      sim.sendMessage({
        from: `${inv.partner}, ${inv.firm}`,
        subject: 'Open office hours',
        kind: 'investor',
        ref: inv.id,
        body: `${inv.blurb}\n\nSend over a deck when you have one. We write checks between $${fmtMoney(inv.checkRange[0])} and $${fmtMoney(inv.checkRange[1])}.`,
      });
    }
    return sim;
  }

  static restore(snapshot: SimSnapshot): Simulation {
    if (snapshot.version !== SAVE_VERSION) throw new Error(`Unsupported save version ${snapshot.version}`);
    const sim = new Simulation(snapshot.config);
    sim.month = snapshot.month;
    sim.rng.setState(snapshot.rngState);
    sim.companies = new Map(snapshot.companies.map((c) => [c.founderId, c]));
    sim.deck = snapshot.deck;
    sim.news = snapshot.news;
    sim.inbox = snapshot.inbox;
    sim.termSheets = snapshot.termSheets;
    sim.focus = snapshot.focus;
    sim.effort = snapshot.effort;
    sim.messageCounter = snapshot.messageCounter;
    sim.over = snapshot.over;
    return sim;
  }

  snapshot(): SimSnapshot {
    return structuredClone({
      version: SAVE_VERSION,
      config: this.config,
      month: this.month,
      rngState: this.rng.getState(),
      companies: [...this.companies.values()],
      deck: this.deck,
      news: this.news,
      inbox: this.inbox,
      termSheets: this.termSheets,
      focus: this.focus,
      effort: this.effort,
      messageCounter: this.messageCounter,
      over: this.over,
    });
  }

  // ---------------------------------------------------------------- queries

  get playerFounder(): FounderProfile {
    return getFounder(this.config.founderId);
  }

  get player(): CompanyState {
    return this.companies.get(this.config.founderId)!;
  }

  focusPerMonth(): number {
    return focusFor(this.playerFounder);
  }

  playerBurn(): number {
    return monthlyBurn(this.player, this.playerFounder, DIFFICULTIES[this.config.difficulty].burnMultiplier);
  }

  playerRunway(): number {
    return runwayMonths(this.player, this.playerBurn());
  }

  dateLabel(month = this.month): string {
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${names[month % 12]} ${this.era.startYear + Math.floor(month / 12)}`;
  }

  targetStage() {
    return nextStage(this.player.stage) ?? this.player.stage;
  }

  scorePlayerDeck(): DeckScore {
    return scoreDeck(this.deck, this.player.actual, this.era, this.targetStage());
  }

  /** Investors who would take a meeting at the player's next stage. */
  availableInvestors() {
    return INVESTORS.filter((inv) => investorFits(inv, this.player) !== null);
  }

  leaderboard(): { founder: FounderProfile; company: CompanyState }[] {
    const rank = (c: CompanyState) => {
      if (c.stage === 'indicted') return -2;
      if (c.stage === 'dead') return -1;
      return c.valuation + c.actual.mrr * 12 + c.cash * 0.1;
    };
    return FOUNDERS.map((f) => ({ founder: f, company: this.companies.get(f.id)! })).sort(
      (a, b) => rank(b.company) - rank(a.company),
    );
  }

  unreadCount(): number {
    return this.inbox.filter((m) => !m.read).length;
  }

  // ---------------------------------------------------------------- actions

  private spend(cost: number): boolean {
    if (this.over || isTerminalStage(this.player.stage)) return false;
    if (this.focus < cost) return false;
    this.focus -= cost;
    return true;
  }

  actBuild(): ActionResult {
    if (!this.spend(1)) return { ok: false, message: 'Out of focus this month.' };
    this.effort.build++;
    this.changed();
    return { ok: true, message: 'You shipped features until 2am.' };
  }

  actGrow(): ActionResult {
    if (!this.spend(1)) return { ok: false, message: 'Out of focus this month.' };
    this.effort.grow++;
    this.changed();
    return { ok: true, message: 'You cold-emailed 200 people and posted a launch thread.' };
  }

  actNetwork(): ActionResult {
    if (!this.spend(1)) return { ok: false, message: 'Out of focus this month.' };
    const p = this.player;
    const f = this.playerFounder;
    p.reputation = clamp(p.reputation + 2 + f.stats.network / 40, 0, 100);
    p.hype = clamp(p.hype + 3 + f.stats.charisma / 40, 0, 100);
    this.changed();
    return { ok: true, message: 'You went to three rooftop mixers and said "we are pre-revenue but post-vision".' };
  }

  actHire(): ActionResult {
    if (this.player.stage === 'idea') return { ok: false, message: 'Raise money before you hire. Nobody works for equity in a deck.' };
    if (!this.spend(1)) return { ok: false, message: 'Out of focus this month.' };
    this.player.headcount++;
    this.player.cash -= 4_000;
    this.changed();
    return { ok: true, message: `Hired employee #${this.player.headcount}. Recruiting fees: $4k.` };
  }

  actFire(): ActionResult {
    if (this.player.headcount === 0) return { ok: false, message: 'There is nobody left to fire but you.' };
    if (!this.spend(1)) return { ok: false, message: 'Out of focus this month.' };
    this.player.headcount--;
    this.player.morale = clamp(this.player.morale - 8, 0, 100);
    this.changed();
    return { ok: true, message: 'You let someone go. The team noticed.' };
  }

  pitchInvestor(investorId: string): PitchResult {
    const investor = getInvestor(investorId);
    if (!investorFits(investor, this.player)) {
      return { outcome: 'wrongStage', probability: 0, message: `${investor.firm} does not invest at your stage.` };
    }
    if ((this.player.investorCooldowns[investorId] ?? 0) > 0) {
      return pitch(this.pitchInput(investorId, 0), this.rng);
    }
    if (!this.spend(2)) return { outcome: 'pass', probability: 0, message: 'Not enough focus left to pitch this month (costs 2).' };
    const score = this.scorePlayerDeck();
    // Lying in a pitch leaves a trail: emails, decks, data rooms.
    if (score.inflation > 1.05) this.player.exposure.evidence += (score.inflation - 1) * 2.5;
    const result = pitch(this.pitchInput(investorId, score.total, score.inflation), this.rng);
    if (result.outcome === 'termSheet' && result.termSheet) {
      this.termSheets.push(result.termSheet);
      this.sendMessage({
        from: `${investor.partner}, ${investor.firm}`,
        subject: `Term sheet: ${STAGE_LABELS[result.termSheet.stage]}`,
        kind: 'termSheet',
        ref: result.termSheet.id,
        body: `${result.message}\n\nThis offer expires at the end of ${this.dateLabel(result.termSheet.expiresMonth)}.`,
      });
    }
    this.changed();
    return result;
  }

  private pitchInput(investorId: string, deckScore: number, inflation = 1) {
    return {
      company: this.player,
      founder: this.playerFounder,
      investor: getInvestor(investorId),
      era: this.era,
      deckScore,
      inflation,
      ask: this.deck.ask,
      investorBonus: DIFFICULTIES[this.config.difficulty].investorBonus,
      scrutiny: this.era.scrutiny,
      month: this.month,
    };
  }

  acceptTermSheet(sheetId: string): ActionResult {
    const sheet = this.termSheets.find((t) => t.id === sheetId);
    if (!sheet) return { ok: false, message: 'That term sheet is gone.' };
    if (sheet.stage !== nextStage(this.player.stage)) return { ok: false, message: 'That offer no longer matches your stage.' };
    acceptTermSheet(this.player, sheet, this.month);
    this.termSheets = this.termSheets.filter((t) => t.id !== sheetId);
    this.resolveMessage(sheetId);
    this.publish(raiseHeadline(this.rng, this.player, this.playerFounder, sheet.amount, sheet.stage, sheet.investorId, this.month));
    this.changed();
    return { ok: true, message: `Wire received: $${fmtMoney(sheet.amount)}. You now own ${(this.player.founderOwnership * 100).toFixed(1)}%.` };
  }

  declineTermSheet(sheetId: string): ActionResult {
    this.termSheets = this.termSheets.filter((t) => t.id !== sheetId);
    this.resolveMessage(sheetId);
    this.changed();
    return { ok: true, message: 'You passed on the term sheet. Bold.' };
  }

  acceptScheme(schemeId: string): ActionResult {
    const scheme = getScheme(schemeId);
    const p = this.player;
    if (p.activeSchemes.some((s) => s.schemeId === schemeId)) return { ok: false, message: 'Already doing that one.' };
    const intensity = TEMPTATION_SETTINGS[this.config.temptation].rewardMultiplier;
    p.activeSchemes.push({ schemeId, startedMonth: this.month, intensity });
    p.reported = this.recomputeReported();
    this.syncDeckTraction();
    this.resolveMessage(schemeId);
    this.changed();
    return { ok: true, message: `"${scheme.name}" is now part of how you operate.` };
  }

  declineScheme(schemeId: string): ActionResult {
    this.resolveMessage(schemeId);
    this.player.morale = clamp(this.player.morale + 2, 0, 100);
    this.changed();
    return { ok: true, message: 'You hung up. The devil will call back.' };
  }

  stopScheme(schemeId: string): ActionResult {
    const p = this.player;
    const before = p.activeSchemes.length;
    p.activeSchemes = p.activeSchemes.filter((s) => s.schemeId !== schemeId);
    if (p.activeSchemes.length === before) return { ok: false, message: 'Not running that scheme.' };
    p.reported = this.recomputeReported();
    this.syncDeckTraction();
    this.changed();
    return { ok: true, message: 'You stopped. The paper trail did not.' };
  }

  comeClean(): ActionResult {
    if (this.player.activeSchemes.length === 0 && this.player.exposure.evidence < 1) {
      return { ok: false, message: 'Nothing to confess. Enjoy the clean conscience.' };
    }
    comeClean(this.player);
    this.syncDeckTraction();
    this.publish({
      month: this.month,
      founderId: this.player.founderId,
      tone: 'scandal',
      headline: `${this.player.name} restates metrics in "transparency update"`,
    });
    this.changed();
    return { ok: true, message: 'You restated every number. Investors are furious. Prosecutors are less interested.' };
  }

  /** Copy reported metrics onto the traction slide (the default the devil wants). */
  syncDeckTraction(): void {
    this.deck.reported = { ...this.player.reported };
  }

  private recomputeReported() {
    return applySchemes(this.player.actual, this.player.activeSchemes);
  }

  // ---------------------------------------------------------------- time

  /**
   * Advance the world one month. Keeps working after the player's game is
   * over so the rest of the class can play out (epilogue / spectator mode).
   */
  endMonth(): void {
    const diff = DIFFICULTIES[this.config.difficulty];
    const tempt = TEMPTATION_SETTINGS[this.config.temptation];
    const ctx = { era: this.era, burnMultiplier: diff.burnMultiplier, month: this.month };

    for (const founder of FOUNDERS) {
      const company = this.companies.get(founder.id)!;
      if (isTerminalStage(company.stage)) continue;
      const isPlayer = founder.id === this.config.founderId;
      const fRng = this.rng.fork(`${founder.id}:${this.month}`);
      let effort = this.effort;

      if (!isPlayer) {
        const roundsBefore = company.rounds.length;
        const d = decideNpcMonth(company, founder, fRng, {
          era: this.era,
          month: this.month,
          burnMultiplier: diff.burnMultiplier,
          investorBonus: 1,
          offerRate: tempt.offerRate,
          rewardMultiplier: tempt.rewardMultiplier,
        });
        effort = d.effort;
        if (company.rounds.length > roundsBefore) {
          const r = company.rounds[company.rounds.length - 1];
          this.publish(raiseHeadline(fRng, company, founder, r.amount, r.stage, r.investorId, this.month));
        }
        if (d.cameClean) {
          this.publish({ month: this.month, founderId: founder.id, tone: 'scandal', headline: `${company.name} quietly restates its metrics` });
        }
      }

      const tick = tickCompany(company, founder, effort, fRng, ctx);
      if (tick.died) {
        this.publish(deathHeadline(fRng, company, founder, this.month));
        if (isPlayer) this.finish('dead', company.endReason ?? 'Ran out of money.');
        continue;
      }
      const milestone = checkMilestones(company, fRng, ctx);
      if (milestone) {
        this.publish(milestoneHeadline(milestone, founder.id, this.month));
        if (isPlayer && isTerminalStage(company.stage)) this.finish(company.stage, company.endReason ?? milestone);
      }
      const exposureEvents = tickExposure(company, fRng, { scrutiny: this.era.scrutiny, month: this.month });
      this.handleExposure(company, founder, exposureEvents, isPlayer, fRng);
    }

    this.month++;
    this.effort = { build: 0, grow: 0 };
    this.focus = this.focusPerMonth();
    this.expireTermSheets();
    this.player.reported = this.recomputeReported();

    if (!this.over) {
      const offer = rollOffer(this.rng, this.player, this.playerBurn(), tempt.offerRate);
      if (offer) this.sendDevilOffer(offer.id);
      this.sendInvestorIntros();
      this.warnRunway();
    }
    if (this.rng.chance(0.6)) this.publish(flavorHeadline(this.rng, this.month));
    if (this.month === EPILOGUE_MONTH && !this.over) {
      this.sendMessage({
        from: 'Valley Business Review',
        subject: 'Three years later...',
        kind: 'press',
        body: 'It has been three years since the Dream Valley class arrived. Check the leaderboard to see who made it, who folded, and who is now represented by counsel.',
      });
    }
    this.events.emit('monthEnded', { month: this.month });
    this.changed();
  }

  private handleExposure(
    company: CompanyState,
    founder: FounderProfile,
    events: ExposureEvent[],
    isPlayer: boolean,
    rng: Rng,
  ): void {
    for (const ev of events) {
      if (ev.kind === 'levelChange') {
        if (isPlayer) {
          this.sendMessage({ from: 'Your Lawyer (hourly)', subject: `Exposure: ${LEVEL_LABELS[company.exposure.level]}`, kind: 'press', body: ev.text });
        }
        continue;
      }
      const item = scandalHeadline(rng, ev.kind, company, founder, this.month);
      if (item) this.publish(item);
      if (isPlayer) this.sendMessage({ from: 'Unknown', subject: 'Heads up', kind: 'press', body: ev.text });
      if (ev.kind === 'indictment') {
        company.stage = 'indicted';
        company.endedMonth = this.month;
        company.endReason = 'Indicted for securities fraud.';
        if (isPlayer) this.finish('indicted', company.endReason);
      }
    }
  }

  private finish(outcome: string, reason: string): void {
    if (this.over) return;
    this.over = true;
    this.events.emit('gameOver', { outcome, reason });
  }

  private expireTermSheets(): void {
    const expired = this.termSheets.filter((t) => t.expiresMonth < this.month);
    for (const t of expired) this.resolveMessage(t.id);
    this.termSheets = this.termSheets.filter((t) => t.expiresMonth >= this.month);
  }

  private sendDevilOffer(schemeId: string): void {
    if (this.inbox.some((m) => m.ref === schemeId && !m.resolved)) return;
    const s = getScheme(schemeId);
    this.sendMessage({
      from: 'Unknown Number',
      subject: s.name,
      kind: 'temptation',
      ref: s.id,
      body: `"${s.whisper}"\n\nWhat it really is: ${s.reality}`,
    });
  }

  private sendInvestorIntros(): void {
    const target = nextStage(this.player.stage);
    if (!target) return;
    for (const inv of this.availableInvestors()) {
      const already = this.inbox.some((m) => m.kind === 'investor' && m.ref === inv.id && m.subject.includes(STAGE_LABELS[target]));
      if (already) continue;
      if (!this.rng.chance(0.35 + this.player.reputation / 200)) continue;
      this.sendMessage({
        from: `${inv.partner}, ${inv.firm}`,
        subject: `Coffee? (${STAGE_LABELS[target]})`,
        kind: 'investor',
        ref: inv.id,
        body: `${inv.blurb}\n\nHeard good things. We are looking at ${STAGE_LABELS[target]} deals in your space.`,
      });
    }
  }

  private warnRunway(): void {
    const runway = this.playerRunway();
    if (runway < 3 && Number.isFinite(runway)) {
      this.sendMessage({
        from: 'Your Bank',
        subject: 'Low balance alert',
        kind: 'system',
        body: `At your current burn of $${fmtMoney(this.playerBurn())}/month you have about ${runway.toFixed(1)} months of cash left.`,
      });
    }
  }

  // ---------------------------------------------------------------- plumbing

  private sendMessage(msg: Omit<InboxMessage, 'id' | 'month' | 'read'>): void {
    const full: InboxMessage = { ...msg, id: `m${++this.messageCounter}`, month: this.month, read: false };
    this.inbox.unshift(full);
    this.events.emit('inbox', full);
  }

  markRead(id: string): void {
    const m = this.inbox.find((x) => x.id === id);
    if (m && !m.read) {
      m.read = true;
      this.changed();
    }
  }

  private resolveMessage(ref: string): void {
    for (const m of this.inbox) if (m.ref === ref) m.resolved = true;
  }

  private publish(item: NewsItem): void {
    this.news.unshift(item);
    if (this.news.length > 200) this.news.length = 200;
    this.events.emit('news', item);
  }

  private changed(): void {
    this.events.emit('changed', {});
  }

  /** Current traction-slide inflation versus reality. */
  deckInflation(): number {
    return computeInflation(this.deck.reported, this.player.actual);
  }
}
