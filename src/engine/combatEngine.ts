import { FIGHTERS } from '../data/fighters';
import { soundEngine } from './sound';
import type {
  CpuDifficulty,
  ElementType,
  FighterAction,
  FighterId,
  GamePhase,
  HudSnapshot,
  InputGlyph,
  MatchStats,
  PlayMode,
} from '../types/game';

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;
export const GROUND_Y = 468;
export const STAGE_LEFT = 76;
export const STAGE_RIGHT = ARENA_WIDTH - 76;
const GRAVITY = 1780;
const ROUND_SECONDS = 99;
const MAX_ENERGY = 300;
const BUFFER_WINDOW_MS = 680;

export interface ProjectileEntity {
  id: number;
  owner: 'p1' | 'p2';
  element: ElementType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  meterGain: number;
  freezes: boolean;
  heavy: boolean;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'spark' | 'shard' | 'ring' | 'dust';
}

export interface ComicCallout {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface BufferedInput {
  token: 'U' | 'D' | 'B' | 'F' | 'L' | 'H' | 'P' | 'S' | 'X';
  rawKey: string;
  time: number;
}

export interface FighterRuntime {
  side: 'p1' | 'p2';
  fighterId: FighterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  displayHp: number;
  maxHp: number;
  energy: number;
  roundsWon: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  hasHitCurrentAction: boolean;
  hitstunTimer: number;
  frozenTimer: number;
  invulnTimer: number;
  projectileCooldown: number;
  specialCooldown: number;
  comboCount: number;
  comboDamage: number;
  comboResetTimer: number;
  maxComboAchieved: number;
  specialsUsed: number;
  lastMoveLabel: string;
  inputBuffer: BufferedInput[];
  recentGlyphs: InputGlyph[];
  animTime: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRoundFinished?: (summary: {
    p1Name: string;
    p2Name: string;
    winnerName: string;
    roundStats: string;
  }) => void;
  onMatchFinished?: (stats: MatchStats) => void;
}

export class CombatEngine {
  public phase: GamePhase = 'CHARACTER_SELECT';
  public playMode: PlayMode = '2p';
  public cpuDifficulty: CpuDifficulty = 'veteran';
  public roundNumber = 1;
  public timerSeconds = ROUND_SECONDS;
  public phaseTimer = 0;
  public hitStopTimer = 0;
  public screenShake = 0;
  public flashAlpha = 0;
  public flashColor = '#FFFFFF';
  public finisherProgress = 0;
  public finisherExecuted = false;
  public winnerSide: 'p1' | 'p2' | null = null;
  public finisherTarget: 'p1' | 'p2' | null = null;
  public bannerTitle = '';
  public bannerSubtitle = '';
  public roundSummaryText = '';

  public p1: FighterRuntime;
  public p2: FighterRuntime;
  public projectiles: ProjectileEntity[] = [];
  public particles: Particle[] = [];
  public callouts: ComicCallout[] = [];

  private keysDown = new Set<string>();
  private nextId = 1;
  private cpuThinkTimer = 0;
  private hudSyncAccumulator = 0;
  private callbacks: EngineCallbacks;

  constructor(p1Id: FighterId, p2Id: FighterId, callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.p1 = this.createFighter('p1', p1Id, 260, 1);
    this.p2 = this.createFighter('p2', p2Id, ARENA_WIDTH - 260, -1);
  }

  private createFighter(
    side: 'p1' | 'p2',
    fighterId: FighterId,
    x: number,
    facing: 1 | -1,
  ): FighterRuntime {
    const profile = FIGHTERS[fighterId];
    return {
      side,
      fighterId,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      hp: profile.maxHp,
      displayHp: profile.maxHp,
      maxHp: profile.maxHp,
      energy: 50,
      roundsWon: 0,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0,
      hasHitCurrentAction: false,
      hitstunTimer: 0,
      frozenTimer: 0,
      invulnTimer: 0,
      projectileCooldown: 0,
      specialCooldown: 0,
      comboCount: 0,
      comboDamage: 0,
      comboResetTimer: 0,
      maxComboAchieved: 0,
      specialsUsed: 0,
      lastMoveLabel: '',
      inputBuffer: [],
      recentGlyphs: [],
      animTime: 0,
    };
  }

  public startMatch(
    p1Id: FighterId,
    p2Id: FighterId,
    mode: PlayMode,
    cpuDifficulty: CpuDifficulty,
  ) {
    this.playMode = mode;
    this.cpuDifficulty = cpuDifficulty;
    this.roundNumber = 1;
    this.winnerSide = null;
    this.finisherTarget = null;
    this.finisherExecuted = false;
    this.p1 = this.createFighter('p1', p1Id, 260, 1);
    this.p2 = this.createFighter('p2', p2Id, ARENA_WIDTH - 260, -1);
    this.startRound(1);
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    this.keysDown.clear();
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'FIGHTING') {
      this.phase = 'PAUSED';
      this.keysDown.clear();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'FIGHTING';
      this.emitHud();
    }
  }

  public clearInputs() {
    this.keysDown.clear();
  }

  private startRound(roundNum: number) {
    this.roundNumber = roundNum;
    this.timerSeconds = ROUND_SECONDS;
    this.projectiles = [];
    this.particles = [];
    this.callouts = [];
    this.finisherTarget = null;
    this.finisherProgress = 0;

    this.resetFighterForRound(this.p1, 260, 1);
    this.resetFighterForRound(this.p2, ARENA_WIDTH - 260, -1);

    this.phase = 'ROUND_INTRO';
    this.phaseTimer = 1.65;
    this.bannerTitle = `ROUND ${roundNum}`;
    this.bannerSubtitle = 'FIGHT!';
    soundEngine.playRoundBell();
    this.emitHud();
  }

  private resetFighterForRound(f: FighterRuntime, x: number, facing: 1 | -1) {
    const profile = FIGHTERS[f.fighterId];
    f.x = x;
    f.y = GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.hp = profile.maxHp;
    f.displayHp = profile.maxHp;
    f.energy = Math.min(MAX_ENERGY, Math.max(50, f.energy));
    f.action = 'idle';
    f.actionTimer = 0;
    f.actionDuration = 0;
    f.hasHitCurrentAction = false;
    f.hitstunTimer = 0;
    f.frozenTimer = 0;
    f.invulnTimer = 0;
    f.projectileCooldown = 0;
    f.specialCooldown = 0;
    f.comboCount = 0;
    f.comboDamage = 0;
    f.comboResetTimer = 0;
    f.inputBuffer = [];
    f.recentGlyphs = [];
  }

  public handleKeyDown(key: string) {
    const norm = key.length === 1 ? key.toLowerCase() : key;
    if (this.keysDown.has(norm)) return;
    this.keysDown.add(norm);

    if (this.phase !== 'FIGHTING' && this.phase !== 'FINISH_WINDOW') return;

    this.processDiscretePress('p1', norm);
    if (this.playMode === '2p') {
      this.processDiscretePress('p2', norm);
    }
  }

  public handleKeyUp(key: string) {
    const norm = key.length === 1 ? key.toLowerCase() : key;
    this.keysDown.delete(norm);
  }

  private recordInput(
    fighter: FighterRuntime,
    token: BufferedInput['token'],
    symbol: string,
    rawKey: string,
  ) {
    const now = performance.now();
    fighter.inputBuffer.push({ token, rawKey, time: now });
    fighter.inputBuffer = fighter.inputBuffer.filter((i) => now - i.time <= BUFFER_WINDOW_MS);

    fighter.recentGlyphs.push({ id: this.nextId++, symbol, time: now });
    if (fighter.recentGlyphs.length > 6) {
      fighter.recentGlyphs.shift();
    }
  }

  private matchesSequence(fighter: FighterRuntime, tokens: BufferedInput['token'][]): boolean {
    const now = performance.now();
    const valid = fighter.inputBuffer.filter((b) => now - b.time <= BUFFER_WINDOW_MS);
    if (valid.length < tokens.length) return false;
    let idx = tokens.length - 1;
    for (let i = valid.length - 1; i >= 0 && idx >= 0; i--) {
      if (valid[i].token === tokens[idx]) {
        idx--;
      }
    }
    return idx < 0;
  }

  private processDiscretePress(side: 'p1' | 'p2', key: string) {
    const fighter = side === 'p1' ? this.p1 : this.p2;
    const opponent = side === 'p1' ? this.p2 : this.p1;

    const map =
      side === 'p1'
        ? {
            left: 'a',
            right: 'd',
            up: 'w',
            down: 's',
            light: 'f',
            heavy: 'g',
            block: 'h',
            projectile: 'r',
            special: 't',
            superKey: 'y',
          }
        : {
            left: 'ArrowLeft',
            right: 'ArrowRight',
            up: 'ArrowUp',
            down: 'ArrowDown',
            light: 'j',
            heavy: 'k',
            block: 'l',
            projectile: 'u',
            special: 'i',
            superKey: 'o',
          };

    // Numpad aliases for Player 2
    const p2Aliases: Record<string, string> = {
      '1': 'j',
      '2': 'k',
      '3': 'l',
      '4': 'u',
      '5': 'i',
      '6': 'o',
    };
    const resolvedKey = side === 'p2' && p2Aliases[key] ? p2Aliases[key] : key;

    // Directional token relative to facing
    if (resolvedKey === map.up) this.recordInput(fighter, 'U', '↑', resolvedKey);
    if (resolvedKey === map.down) this.recordInput(fighter, 'D', '↓', resolvedKey);
    if (resolvedKey === map.left) {
      this.recordInput(fighter, fighter.facing === 1 ? 'B' : 'F', '←', resolvedKey);
    }
    if (resolvedKey === map.right) {
      this.recordInput(fighter, fighter.facing === 1 ? 'F' : 'B', '→', resolvedKey);
    }

    // FINISH WINDOW — check finisher sequence or instant superKey trigger!
    if (this.phase === 'FINISH_WINDOW' && this.winnerSide === side) {
      if (resolvedKey === map.superKey) {
        this.recordInput(fighter, 'X', 'FIN', resolvedKey);
        this.triggerFinisherCinematic(fighter, opponent);
        return;
      }
      if (resolvedKey === map.special || resolvedKey === map.heavy) {
        if (this.matchesSequence(fighter, ['D', 'F']) || this.matchesSequence(fighter, ['D', 'D'])) {
          this.triggerFinisherCinematic(fighter, opponent);
          return;
        }
      }
      return;
    }

    if (this.phase !== 'FIGHTING') return;

    // Combo Breaker while in hitstun (costs 2 bars = 200 energy)
    if (
      (fighter.action === 'hitstun' || fighter.action === 'frozen') &&
      resolvedKey === map.block &&
      fighter.energy >= 200
    ) {
      this.executeComboBreaker(fighter, opponent);
      return;
    }

    if (!this.canInitiateAction(fighter)) return;

    // Dedicated Super Art (3 bars = 300 energy)
    if (resolvedKey === map.superKey) {
      this.recordInput(fighter, 'X', 'SUP', resolvedKey);
      if (fighter.energy >= 300) {
        this.startSuperArt(fighter);
      } else {
        this.spawnCallout('NEED 3 BARS', fighter.x, fighter.y - 135, '#9BA3B8', 0.85);
      }
      return;
    }

    // Dedicated Projectile Attack
    if (resolvedKey === map.projectile) {
      this.recordInput(fighter, 'P', 'PRJ', resolvedKey);
      this.startProjectile(fighter, false);
      return;
    }

    // Dedicated Special Move (or EX Special if preceded by ↓ ↓ and >= 100 energy)
    if (resolvedKey === map.special) {
      this.recordInput(fighter, 'S', 'SPC', resolvedKey);
      const isEx = this.matchesSequence(fighter, ['D', 'D', 'S']) && fighter.energy >= 100;
      this.startSpecial(fighter, isEx);
      return;
    }

    // Light Attack (or directional combo ↓ → + Light -> Projectile!)
    if (resolvedKey === map.light) {
      this.recordInput(fighter, 'L', 'L', resolvedKey);
      if (this.matchesSequence(fighter, ['D', 'F', 'L'])) {
        this.startProjectile(fighter, true);
        return;
      }
      this.startBasicAttack(fighter, 'light');
      return;
    }

    // Heavy Attack (or directional combo ← → + Heavy -> Special!)
    if (resolvedKey === map.heavy) {
      this.recordInput(fighter, 'H', 'H', resolvedKey);
      if (this.matchesSequence(fighter, ['B', 'F', 'H'])) {
        this.startSpecial(fighter, fighter.energy >= 100);
        return;
      }
      this.startBasicAttack(fighter, 'heavy');
      return;
    }

    // Jump
    if (resolvedKey === map.up && fighter.y >= GROUND_Y - 1) {
      fighter.vy = FIGHTERS[fighter.fighterId].jumpForce;
      fighter.action = 'jump';
      fighter.actionTimer = 0;
      fighter.actionDuration = 0.5;
    }
  }

  private canInitiateAction(f: FighterRuntime): boolean {
    if (f.frozenTimer > 0 || f.hitstunTimer > 0) return false;
    if (
      f.action === 'idle' ||
      f.action === 'walk_fwd' ||
      f.action === 'walk_back' ||
      f.action === 'crouch' ||
      f.action === 'jump' ||
      f.action === 'block'
    ) {
      return true;
    }
    // Allow cancel from light attack into specials/super on late frames
    if (f.action === 'light' && f.actionTimer >= f.actionDuration * 0.45) {
      return true;
    }
    return false;
  }

  private startBasicAttack(f: FighterRuntime, kind: 'light' | 'heavy') {
    f.action = kind;
    f.actionTimer = 0;
    f.actionDuration = kind === 'light' ? 0.25 : 0.42;
    f.hasHitCurrentAction = false;
    f.lastMoveLabel = kind === 'light' ? 'Quick Strike' : 'Heavy Smash';
    if (f.y >= GROUND_Y - 1) {
      f.vx = f.facing * (kind === 'light' ? 90 : 140);
    }
  }

  private startProjectile(f: FighterRuntime, viaCombo: boolean) {
    if (f.projectileCooldown > 0) return;
    const profile = FIGHTERS[f.fighterId];
    f.action = 'projectile';
    f.actionTimer = 0;
    f.actionDuration = 0.38;
    f.hasHitCurrentAction = false;
    f.projectileCooldown = 0.72;
    f.specialsUsed++;
    f.vx = -f.facing * 40;
    f.lastMoveLabel = viaCombo ? `${profile.projectileName} (Combo!)` : profile.projectileName;

    const speedMap: Record<ElementType, number> = {
      flame: 620,
      cryo: 560,
      storm: 710,
      earth: 490,
    };

    const damageBonus = viaCombo ? 1.15 : 1.0;
    const baseDamage = profile.moves[0].damage * damageBonus;

    this.projectiles.push({
      id: this.nextId++,
      owner: f.side,
      element: profile.element,
      x: f.x + f.facing * 54,
      y: f.y - 78,
      vx: f.facing * speedMap[profile.element],
      vy: 0,
      radius: profile.element === 'earth' ? 25 : 18,
      damage: Math.round(baseDamage),
      meterGain: 24,
      freezes: profile.element === 'cryo',
      heavy: profile.element === 'earth',
      life: 2.2,
    });

    f.energy = Math.min(MAX_ENERGY, f.energy + 12);
    soundEngine.playProjectile(profile.element);
    this.spawnBurst(f.x + f.facing * 45, f.y - 78, profile.primaryColor, 10, 'spark');
  }

  private startSpecial(f: FighterRuntime, exEnhanced: boolean) {
    if (f.specialCooldown > 0) return;
    const profile = FIGHTERS[f.fighterId];
    if (exEnhanced) {
      f.energy = Math.max(0, f.energy - 100);
      f.invulnTimer = 0.25;
      this.spawnCallout('EX ENHANCED!', f.x, f.y - 140, '#F59E0B', 1.05);
    }

    f.action = 'special';
    f.actionTimer = 0;
    f.actionDuration = 0.52;
    f.hasHitCurrentAction = false;
    f.specialCooldown = 0.85;
    f.specialsUsed++;
    f.lastMoveLabel = exEnhanced ? `EX ${profile.specialName}` : profile.specialName;

    const opponent = f.side === 'p1' ? this.p2 : this.p1;
    if (profile.id === 'ignis') {
      // Teleport slightly in front of opponent and uppercut!
      const targetX = Math.max(
        STAGE_LEFT + 30,
        Math.min(STAGE_RIGHT - 30, opponent.x - f.facing * 68),
      );
      this.spawnBurst(f.x, f.y - 60, profile.primaryColor, 14, 'spark');
      f.x = targetX;
      f.vy = -420;
      f.vx = f.facing * 150;
      this.spawnBurst(f.x, f.y - 60, profile.inkHighlight, 16, 'spark');
    } else if (profile.id === 'frostveil') {
      f.vx = f.facing * (exEnhanced ? 660 : 540);
    } else if (profile.id === 'voltshogun') {
      f.vx = f.facing * (exEnhanced ? 720 : 600);
      f.vy = -120;
    } else {
      // Terrakhan seismic stomp shockwave
      f.vx = f.facing * 120;
      this.screenShake = Math.max(this.screenShake, 10);
      this.spawnBurst(f.x, GROUND_Y, profile.primaryColor, 18, 'shard');
    }

    soundEngine.playSpecial();
  }

  private startSuperArt(f: FighterRuntime) {
    const profile = FIGHTERS[f.fighterId];
    f.energy = Math.max(0, f.energy - 300);
    f.action = 'super';
    f.actionTimer = 0;
    f.actionDuration = 0.72;
    f.hasHitCurrentAction = false;
    f.invulnTimer = 0.45;
    f.specialsUsed++;
    f.lastMoveLabel = profile.superName;
    f.vx = f.facing * 520;

    this.flashAlpha = 0.55;
    this.flashColor = profile.primaryColor;
    this.hitStopTimer = 0.14;
    this.screenShake = 14;
    this.spawnCallout(profile.superName.toUpperCase(), f.x, f.y - 150, profile.inkHighlight, 1.25);
    this.spawnBurst(f.x, f.y - 75, profile.primaryColor, 26, 'spark');
    soundEngine.playFinisherStinger();

    // Also launch a twin super projectile wave!
    this.projectiles.push({
      id: this.nextId++,
      owner: f.side,
      element: profile.element,
      x: f.x + f.facing * 56,
      y: f.y - 82,
      vx: f.facing * 740,
      vy: 0,
      radius: 28,
      damage: Math.round(profile.moves[3].damage * 0.48),
      meterGain: 0,
      freezes: profile.element === 'cryo',
      heavy: true,
      life: 1.8,
    });
  }

  private executeComboBreaker(defender: FighterRuntime, attacker: FighterRuntime) {
    defender.energy = Math.max(0, defender.energy - 200);
    defender.hitstunTimer = 0;
    defender.frozenTimer = 0;
    defender.invulnTimer = 0.45;
    defender.action = 'breaker';
    defender.actionTimer = 0;
    defender.actionDuration = 0.34;
    defender.lastMoveLabel = 'COMBO BREAKER';

    const pushDir = attacker.x >= defender.x ? 1 : -1;
    attacker.vx = pushDir * 560;
    attacker.vy = -260;
    attacker.hitstunTimer = 0.35;
    attacker.action = 'hitstun';

    this.screenShake = 11;
    this.flashAlpha = 0.35;
    this.flashColor = '#38BDF8';
    this.spawnCallout('BREAKER!', defender.x, defender.y - 135, '#38BDF8', 1.2);
    this.spawnBurst(defender.x, defender.y - 70, '#38BDF8', 22, 'ring');
    soundEngine.playSpecial();
  }

  private triggerFinisherCinematic(victor: FighterRuntime, victim: FighterRuntime) {
    const profile = FIGHTERS[victor.fighterId];
    this.phase = 'FINISHER_CINEMATIC';
    this.phaseTimer = 3.1;
    this.finisherProgress = 0;
    this.finisherExecuted = true;
    this.bannerTitle = profile.finisherName;
    this.bannerSubtitle = 'FATALITY!';

    victor.action = 'finisher_cast';
    victor.vx = 0;
    victim.action = 'finisher_victim';
    victim.vx = 0;

    this.flashAlpha = 0.85;
    this.flashColor = profile.primaryColor;
    this.screenShake = 20;
    this.spawnBurst(victim.x, victim.y - 75, profile.primaryColor, 44, 'spark');
    this.spawnBurst(victim.x, victim.y - 75, profile.inkHighlight, 28, 'shard');
    this.spawnCallout('FATALITY!', ARENA_WIDTH / 2, 200, '#E11D48', 1.7);
    soundEngine.playFinisherStinger();
    this.emitHud();
  }

  public step(dtRaw: number) {
    const dt = Math.min(0.05, dtRaw);

    if (this.phase === 'PAUSED' || this.phase === 'CHARACTER_SELECT') {
      this.p1.animTime += dt * 0.5;
      this.p2.animTime += dt * 0.5;
      return;
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 36);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);

    // Update particles & comic callouts even during hit-stop
    this.updateEffects(dt);

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Smooth delayed damage bar catch-up
    [this.p1, this.p2].forEach((f) => {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - dt * 420);
      } else {
        f.displayHp = f.hp;
      }
      f.animTime += dt;
    });

    if (this.phase === 'ROUND_INTRO') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.45) {
        this.bannerTitle = 'FIGHT!';
        this.bannerSubtitle = '';
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHTING';
        this.bannerTitle = '';
        this.bannerSubtitle = '';
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'FINISHER_CINEMATIC') {
      this.phaseTimer -= dt;
      this.finisherProgress = Math.min(1, 1 - this.phaseTimer / 3.1);
      if (Math.random() < 0.45 && this.finisherTarget) {
        const victim = this.finisherTarget === 'p1' ? this.p1 : this.p2;
        const victor = this.finisherTarget === 'p1' ? this.p2 : this.p1;
        const profile = FIGHTERS[victor.fighterId];
        this.spawnBurst(
          victim.x + (Math.random() - 0.5) * 90,
          victim.y - 30 - Math.random() * 110,
          profile.primaryColor,
          4,
          'spark',
        );
      }
      if (this.phaseTimer <= 0) {
        if (this.finisherTarget) {
          const victim = this.finisherTarget === 'p1' ? this.p1 : this.p2;
          const victor = this.finisherTarget === 'p1' ? this.p2 : this.p1;
          victim.action = 'ko';
          victor.action = 'victory';
        }
        this.finishMatch();
      }
      this.syncHudThrottled(dt);
      return;
    }

    if (this.phase === 'FINISH_WINDOW') {
      this.phaseTimer -= dt;
      // Winner can still walk closer during Finish Window
      const victor = this.winnerSide === 'p1' ? this.p1 : this.p2;
      const victim = this.winnerSide === 'p1' ? this.p2 : this.p1;
      this.updateFighterMovement(victor, victim, dt, false);
      victim.action = 'dazed';
      victim.vx *= 0.85;
      this.applyPhysics(victor, dt);
      this.applyPhysics(victim, dt);

      // If CPU won, let CPU execute finisher after 1.6s!
      if (this.playMode === 'cpu' && this.winnerSide === 'p2' && this.phaseTimer < 3.4) {
        this.triggerFinisherCinematic(this.p2, this.p1);
        return;
      }

      if (this.phaseTimer <= 0) {
        victim.action = 'ko';
        victor.action = 'victory';
        this.finishMatch();
      }
      this.syncHudThrottled(dt);
      return;
    }

    if (this.phase === 'ROUND_OVER') {
      this.phaseTimer -= dt;
      this.applyPhysics(this.p1, dt);
      this.applyPhysics(this.p2, dt);
      if (this.phaseTimer <= 0) {
        this.startRound(this.roundNumber + 1);
      }
      this.syncHudThrottled(dt);
      return;
    }

    if (this.phase === 'MATCH_OVER') {
      this.syncHudThrottled(dt);
      return;
    }

    // Active FIGHTING loop
    this.timerSeconds = Math.max(0, this.timerSeconds - dt);
    if (this.timerSeconds <= 0) {
      const winner: 'p1' | 'p2' = this.p1.hp >= this.p2.hp ? 'p1' : 'p2';
      this.handleRoundEnd(winner, 'TIME OVER');
      return;
    }

    // Auto-face opponents when on ground and idle/walking
    if (this.p1.x < this.p2.x) {
      if (this.canTurn(this.p1)) this.p1.facing = 1;
      if (this.canTurn(this.p2)) this.p2.facing = -1;
    } else {
      if (this.canTurn(this.p1)) this.p1.facing = -1;
      if (this.canTurn(this.p2)) this.p2.facing = 1;
    }

    this.updateFighterMovement(this.p1, this.p2, dt, false);
    if (this.playMode === 'cpu') {
      this.updateCpuFighter(dt);
    } else {
      this.updateFighterMovement(this.p2, this.p1, dt, false);
    }

    this.applyPhysics(this.p1, dt);
    this.applyPhysics(this.p2, dt);
    this.resolveBodyPush();

    this.checkMeleeHit(this.p1, this.p2);
    this.checkMeleeHit(this.p2, this.p1);
    this.updateProjectiles(dt);

    // Check KO
    if (this.p1.hp <= 0 || this.p2.hp <= 0) {
      const winner: 'p1' | 'p2' = this.p2.hp <= 0 ? 'p1' : 'p2';
      this.handleRoundEnd(winner, 'K.O.');
      return;
    }

    this.syncHudThrottled(dt);
  }

  private canTurn(f: FighterRuntime): boolean {
    return (
      f.y >= GROUND_Y - 1 &&
      (f.action === 'idle' ||
        f.action === 'walk_fwd' ||
        f.action === 'walk_back' ||
        f.action === 'crouch' ||
        f.action === 'block')
    );
  }

  private updateFighterMovement(
    f: FighterRuntime,
    _opponent: FighterRuntime,
    dt: number,
    isCpu: boolean,
  ) {
    f.projectileCooldown = Math.max(0, f.projectileCooldown - dt);
    f.specialCooldown = Math.max(0, f.specialCooldown - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) {
        f.comboCount = 0;
        f.comboDamage = 0;
      }
    }

    if (f.frozenTimer > 0) {
      f.frozenTimer -= dt;
      f.action = 'frozen';
      f.vx *= 0.8;
      if (f.frozenTimer <= 0) {
        f.action = 'idle';
      }
      return;
    }

    if (f.hitstunTimer > 0) {
      f.hitstunTimer -= dt;
      f.action = 'hitstun';
      if (f.hitstunTimer <= 0) {
        f.action = 'idle';
      }
      return;
    }

    // Active attack/special timers
    if (
      f.action === 'light' ||
      f.action === 'heavy' ||
      f.action === 'projectile' ||
      f.action === 'special' ||
      f.action === 'super' ||
      f.action === 'breaker'
    ) {
      f.actionTimer += dt;
      if (f.y >= GROUND_Y - 1) {
        f.vx *= Math.pow(0.08, dt);
      }
      if (f.actionTimer >= f.actionDuration) {
        f.action = f.y < GROUND_Y - 1 ? 'jump' : 'idle';
        f.actionTimer = 0;
      }
      return;
    }

    if (isCpu) return;

    const map =
      f.side === 'p1'
        ? { left: 'a', right: 'd', down: 's', block: 'h' }
        : { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', block: 'l' };

    const leftDown = this.keysDown.has(map.left);
    const rightDown = this.keysDown.has(map.right);
    const downDown = this.keysDown.has(map.down);
    const blockDown =
      this.keysDown.has(map.block) || (f.side === 'p2' && this.keysDown.has('3'));

    const speed = FIGHTERS[f.fighterId].moveSpeed;

    if (f.y < GROUND_Y - 1) {
      f.action = 'jump';
      if (leftDown) f.vx = -speed * 0.85;
      else if (rightDown) f.vx = speed * 0.85;
      return;
    }

    if (blockDown) {
      f.action = 'block';
      f.vx *= 0.72;
      return;
    }

    if (downDown) {
      f.action = 'crouch';
      f.vx *= 0.72;
      return;
    }

    if (leftDown && !rightDown) {
      f.vx = -speed;
      f.action = f.facing === -1 ? 'walk_fwd' : 'walk_back';
    } else if (rightDown && !leftDown) {
      f.vx = speed;
      f.action = f.facing === 1 ? 'walk_fwd' : 'walk_back';
    } else {
      f.vx *= 0.65;
      if (Math.abs(f.vx) < 10) f.vx = 0;
      f.action = 'idle';
    }
  }

  private updateCpuFighter(dt: number) {
    this.updateFighterMovement(this.p2, this.p1, dt, true);
    if (!this.canInitiateAction(this.p2)) return;

    this.cpuThinkTimer -= dt;
    const dist = Math.abs(this.p1.x - this.p2.x);
    const speed = FIGHTERS[this.p2.fighterId].moveSpeed;

    const aggro =
      this.cpuDifficulty === 'grandmaster'
        ? 0.92
        : this.cpuDifficulty === 'veteran'
          ? 0.68
          : 0.42;

    // React to incoming projectiles
    const incomingProj = this.projectiles.find(
      (p) => p.owner === 'p1' && Math.abs(p.x - this.p2.x) < 185,
    );
    if (incomingProj && Math.random() < aggro * 0.8) {
      if (this.p2.y >= GROUND_Y - 1 && Math.random() < 0.55) {
        this.p2.vy = FIGHTERS[this.p2.fighterId].jumpForce;
        this.p2.action = 'jump';
      } else {
        this.p2.action = 'block';
        this.p2.vx = 0;
      }
      return;
    }

    if (this.cpuThinkTimer > 0) return;
    this.cpuThinkTimer =
      this.cpuDifficulty === 'grandmaster'
        ? 0.14
        : this.cpuDifficulty === 'veteran'
          ? 0.26
          : 0.42;

    // Use Super when full
    if (this.p2.energy >= 300 && dist < 340 && Math.random() < aggro * 0.7) {
      this.startSuperArt(this.p2);
      return;
    }

    // Block if P1 is swinging close
    if (
      dist < 135 &&
      (this.p1.action === 'light' || this.p1.action === 'heavy' || this.p1.action === 'special') &&
      Math.random() < aggro * 0.65
    ) {
      this.p2.action = 'block';
      this.p2.vx = 0;
      return;
    }

    if (dist > 280) {
      // Mid/far range: advance or fire projectile
      if (this.p2.projectileCooldown <= 0 && Math.random() < aggro * 0.55) {
        this.startProjectile(this.p2, false);
      } else if (this.p2.specialCooldown <= 0 && Math.random() < aggro * 0.25) {
        this.startSpecial(this.p2, this.p2.energy >= 100 && Math.random() < 0.4);
      } else {
        this.p2.vx = this.p2.facing * speed * 0.92;
        this.p2.action = 'walk_fwd';
      }
    } else if (dist > 118) {
      if (this.p2.specialCooldown <= 0 && Math.random() < aggro * 0.45) {
        this.startSpecial(this.p2, this.p2.energy >= 100 && Math.random() < 0.35);
      } else {
        this.p2.vx = this.p2.facing * speed;
        this.p2.action = 'walk_fwd';
      }
    } else {
      // Close combat
      const roll = Math.random();
      if (roll < 0.44) {
        this.startBasicAttack(this.p2, 'light');
      } else if (roll < 0.76) {
        this.startBasicAttack(this.p2, 'heavy');
      } else if (this.p2.specialCooldown <= 0) {
        this.startSpecial(this.p2, this.p2.energy >= 100 && Math.random() < 0.5);
      } else {
        this.p2.vx = -this.p2.facing * speed * 0.75;
        this.p2.action = 'walk_back';
      }
    }
  }

  private applyPhysics(f: FighterRuntime, dt: number) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y < GROUND_Y) {
      f.vy += GRAVITY * dt;
    } else {
      f.y = GROUND_Y;
      f.vy = 0;
      if (f.action === 'jump') {
        f.action = 'idle';
      }
    }

    if (f.x < STAGE_LEFT) f.x = STAGE_LEFT;
    if (f.x > STAGE_RIGHT) f.x = STAGE_RIGHT;
  }

  private resolveBodyPush() {
    const minDist = 66;
    const dx = this.p2.x - this.p1.x;
    const absDx = Math.abs(dx);
    const sameHeight = Math.abs(this.p1.y - this.p2.y) < 95;
    if (sameHeight && absDx < minDist) {
      const overlap = (minDist - absDx) / 2;
      const dir = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(STAGE_LEFT, this.p1.x - dir * overlap);
      this.p2.x = Math.min(STAGE_RIGHT, this.p2.x + dir * overlap);
    }
  }

  private checkMeleeHit(attacker: FighterRuntime, defender: FighterRuntime) {
    if (attacker.hasHitCurrentAction) return;
    if (
      attacker.action !== 'light' &&
      attacker.action !== 'heavy' &&
      attacker.action !== 'special' &&
      attacker.action !== 'super'
    ) {
      return;
    }

    // Active hitbox window
    const progress = attacker.actionTimer / Math.max(0.01, attacker.actionDuration);
    if (progress < 0.22 || progress > 0.72) return;

    const profile = FIGHTERS[attacker.fighterId];
    const isStomp = attacker.action === 'special' && profile.id === 'terrakhan';
    const reach =
      attacker.action === 'light'
        ? 98
        : attacker.action === 'heavy'
          ? 118
          : isStomp
            ? 235
            : 138;

    const dx = (defender.x - attacker.x) * attacker.facing;
    const dy = Math.abs(defender.y - attacker.y);

    const hitDetected = isStomp
      ? Math.abs(defender.x - attacker.x) <= reach && defender.y >= GROUND_Y - 22
      : dx >= -18 && dx <= reach && dy < 115;

    if (!hitDetected) return;

    attacker.hasHitCurrentAction = true;

    const baseDamage =
      attacker.action === 'light'
        ? Math.round(52 * profile.powerScale)
        : attacker.action === 'heavy'
          ? Math.round(92 * profile.powerScale)
          : attacker.action === 'special'
            ? profile.moves[1].damage
            : Math.round(profile.moves[3].damage * 0.65);

    this.applyDamage(attacker, defender, {
      damage: baseDamage,
      heavy: attacker.action !== 'light',
      unblockable: isStomp,
      freezes: false,
      knockbackX: attacker.facing * (attacker.action === 'light' ? 190 : 340),
      knockbackY:
        attacker.action === 'special' || attacker.action === 'super' ? -330 : attacker.action === 'heavy' ? -150 : 0,
      meterAttacker: attacker.action === 'super' ? 0 : attacker.action === 'special' ? 28 : 18,
      meterDefender: 26,
      callout:
        attacker.action === 'super'
          ? 'SUPER!'
          : isStomp
            ? 'QUAKE!'
            : attacker.action === 'special'
              ? 'SPECIAL!'
              : attacker.action === 'heavy'
                ? 'CRACK!'
                : 'BAM!',
    });
  }

  private updateProjectiles(dt: number) {
    const remaining: ProjectileEntity[] = [];

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (Math.random() < 0.6) {
        const col =
          p.element === 'flame'
            ? '#F97316'
            : p.element === 'cryo'
              ? '#38BDF8'
              : p.element === 'storm'
                ? '#A78BFA'
                : '#84CC16';
        this.particles.push({
          x: p.x,
          y: p.y + (Math.random() - 0.5) * 10,
          vx: -p.vx * 0.14,
          vy: (Math.random() - 0.5) * 50,
          size: 4 + Math.random() * 4,
          color: col,
          life: 0.22,
          maxLife: 0.22,
          shape: 'spark',
        });
      }

      if (p.life <= 0 || p.x < -60 || p.x > ARENA_WIDTH + 60) continue;

      // Projectile vs Projectile clash
      let clashed = false;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const other = this.projectiles[j];
        if (other.owner !== p.owner && Math.hypot(p.x - other.x, p.y - other.y) < p.radius + other.radius) {
          this.spawnBurst((p.x + other.x) / 2, p.y, '#FDE047', 16, 'spark');
          this.spawnCallout('CLASH!', (p.x + other.x) / 2, p.y - 30, '#FDE047', 1.0);
          soundEngine.playBlock();
          if (!p.heavy) clashed = true;
          if (!other.heavy) other.life = 0;
        }
      }
      if (clashed) continue;

      const attacker = p.owner === 'p1' ? this.p1 : this.p2;
      const defender = p.owner === 'p1' ? this.p2 : this.p1;

      const hitX = Math.abs(p.x - defender.x) < p.radius + 32;
      const hitY = p.y >= defender.y - 128 && p.y <= defender.y - 8;

      if (hitX && hitY) {
        this.applyDamage(attacker, defender, {
          damage: p.damage,
          heavy: p.heavy || p.freezes,
          unblockable: false,
          freezes: p.freezes,
          knockbackX: Math.sign(p.vx) * 240,
          knockbackY: p.heavy ? -160 : 0,
          meterAttacker: p.meterGain,
          meterDefender: 22,
          callout: p.freezes
            ? 'FROZEN!'
            : p.element === 'flame'
              ? 'BLAZE!'
              : p.element === 'storm'
                ? 'ZAP!'
                : 'CRUSH!',
        });
        continue;
      }

      remaining.push(p);
    }

    this.projectiles = remaining;
  }

  private applyDamage(
    attacker: FighterRuntime,
    defender: FighterRuntime,
    opts: {
      damage: number;
      heavy: boolean;
      unblockable: boolean;
      freezes: boolean;
      knockbackX: number;
      knockbackY: number;
      meterAttacker: number;
      meterDefender: number;
      callout: string;
    },
  ) {
    if (defender.invulnTimer > 0) return;

    const isBlocked = defender.action === 'block' && !opts.unblockable && defender.frozenTimer <= 0;
    const profile = FIGHTERS[attacker.fighterId];

    if (isBlocked) {
      const chip = Math.max(8, Math.round(opts.damage * 0.16));
      defender.hp = Math.max(1, defender.hp - chip);
      defender.vx = opts.knockbackX * 0.45;
      // Both players still build meter on block!
      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + Math.round(opts.meterAttacker * 0.6));
      defender.energy = Math.min(MAX_ENERGY, defender.energy + Math.round(opts.meterDefender * 0.7));
      this.spawnBurst((attacker.x + defender.x) / 2, defender.y - 78, '#93C5FD', 10, 'ring');
      this.spawnCallout('BLOCKED', defender.x, defender.y - 125, '#93C5FD', 0.85);
      soundEngine.playBlock();
      return;
    }

    // Combo scaling after 3 hits to keep rounds intense and fair
    const comboMult = attacker.comboCount >= 3 ? Math.max(0.55, 1 - (attacker.comboCount - 2) * 0.1) : 1;
    const finalDamage = Math.max(18, Math.round(opts.damage * comboMult));

    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.vx = opts.knockbackX;
    defender.vy = opts.knockbackY;

    // Energy meter fills BOTH when landing attacks AND when taking damage!
    attacker.energy = Math.min(MAX_ENERGY, attacker.energy + opts.meterAttacker);
    defender.energy = Math.min(MAX_ENERGY, defender.energy + opts.meterDefender);

    // Update combo counter
    attacker.comboCount += 1;
    attacker.comboDamage += finalDamage;
    attacker.comboResetTimer = 1.65;
    if (attacker.comboCount > attacker.maxComboAchieved) {
      attacker.maxComboAchieved = attacker.comboCount;
    }

    if (opts.freezes && defender.hp > 0) {
      defender.frozenTimer = 1.1;
      defender.hitstunTimer = 0;
      defender.action = 'frozen';
      this.spawnBurst(defender.x, defender.y - 74, '#38BDF8', 20, 'shard');
    } else {
      defender.hitstunTimer = opts.heavy ? 0.36 : 0.22;
      defender.action = 'hitstun';
      this.spawnBurst(defender.x, defender.y - 78, profile.primaryColor, opts.heavy ? 18 : 10, 'spark');
    }

    this.hitStopTimer = opts.heavy ? 0.065 : 0.03;
    this.screenShake = Math.max(this.screenShake, opts.heavy ? 10 : 4);
    this.spawnCallout(opts.callout, defender.x, defender.y - 124, profile.inkHighlight, opts.heavy ? 1.1 : 0.9);
    soundEngine.playHit(opts.heavy);
  }

  private handleRoundEnd(winner: 'p1' | 'p2', reason: string) {
    const victor = winner === 'p1' ? this.p1 : this.p2;
    const loser = winner === 'p1' ? this.p2 : this.p1;
    victor.roundsWon += 1;
    this.winnerSide = winner;
    this.projectiles = [];

    const p1Profile = FIGHTERS[this.p1.fighterId];
    const p2Profile = FIGHTERS[this.p2.fighterId];
    const victorProfile = FIGHTERS[victor.fighterId];

    this.roundSummaryText = `${victorProfile.name} wins Round ${this.roundNumber} (${reason})`;
    this.callbacks.onRoundFinished?.({
      p1Name: p1Profile.name,
      p2Name: p2Profile.name,
      winnerName: victorProfile.name,
      roundStats: `Round ${this.roundNumber} ended by ${reason}. P1 HP ${this.p1.hp}/${this.p1.maxHp} (Max Combo ${this.p1.maxComboAchieved}), P2 HP ${this.p2.hp}/${this.p2.maxHp} (Max Combo ${this.p2.maxComboAchieved}).`,
    });

    // Best of 3 -> 2 round wins opens the iconic FINISH THEM! window!
    if (victor.roundsWon >= 2) {
      this.phase = 'FINISH_WINDOW';
      this.phaseTimer = 5.0;
      this.finisherTarget = winner === 'p1' ? 'p2' : 'p1';
      loser.hp = 1;
      loser.action = 'dazed';
      loser.frozenTimer = 0;
      loser.hitstunTimer = 0;
      this.bannerTitle = 'FINISH THEM!';
      this.bannerSubtitle =
        winner === 'p1'
          ? `${victorProfile.finisherName}: ${victorProfile.finisherSequenceLabels.p1}`
          : `${victorProfile.finisherName}: ${victorProfile.finisherSequenceLabels.p2}`;
      soundEngine.playFinisherStinger();
      this.emitHud();
      return;
    }

    // Normal round victory -> proceed to next round
    loser.action = 'ko';
    victor.action = 'victory';
    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.6;
    this.bannerTitle = `${victorProfile.name} WINS`;
    this.bannerSubtitle = reason;
    soundEngine.playRoundBell();
    this.emitHud();
  }

  private finishMatch() {
    const winner = this.winnerSide ?? 'p1';
    const victor = winner === 'p1' ? this.p1 : this.p2;
    const p1Profile = FIGHTERS[this.p1.fighterId];
    const p2Profile = FIGHTERS[this.p2.fighterId];
    const victorProfile = FIGHTERS[victor.fighterId];

    this.phase = 'MATCH_OVER';
    this.bannerTitle = `${victorProfile.name} VICTORIOUS`;
    this.bannerSubtitle = this.finisherExecuted
      ? `${victorProfile.finisherName} · FATALITY!`
      : `Match Complete (${this.p1.roundsWon} - ${this.p2.roundsWon})`;

    this.callbacks.onMatchFinished?.({
      p1Name: p1Profile.name,
      p2Name: p2Profile.name,
      winnerName: victorProfile.name,
      winnerSide: winner,
      p1Rounds: this.p1.roundsWon,
      p2Rounds: this.p2.roundsWon,
      p1MaxCombo: this.p1.maxComboAchieved,
      p2MaxCombo: this.p2.maxComboAchieved,
      p1SpecialsUsed: this.p1.specialsUsed,
      p2SpecialsUsed: this.p2.specialsUsed,
      finisherUsed: this.finisherExecuted,
      timestamp: Date.now(),
    });
    this.emitHud();
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    shape: Particle['shape'],
  ) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 290;
      const maxLife = 0.24 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 4 + Math.random() * 6,
        color,
        life: maxLife,
        maxLife,
        shape,
      });
    }
  }

  private spawnCallout(text: string, x: number, y: number, color: string, scale: number) {
    this.callouts.push({
      id: this.nextId++,
      text,
      x: Math.max(95, Math.min(ARENA_WIDTH - 95, x)),
      y: Math.max(95, y),
      color,
      life: 0.72,
      maxLife: 0.72,
      scale,
    });
  }

  private updateEffects(dt: number) {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 460 * dt;
      return p.life > 0;
    });

    this.callouts = this.callouts.filter((c) => {
      c.life -= dt;
      c.y -= 36 * dt;
      return c.life > 0;
    });
  }

  private syncHudThrottled(dt: number) {
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      phase: this.phase,
      roundNumber: this.roundNumber,
      timerSeconds: Math.ceil(this.timerSeconds),
      p1: {
        fighterId: this.p1.fighterId,
        name: FIGHTERS[this.p1.fighterId].name,
        hp: this.p1.hp,
        displayHp: Math.round(this.p1.displayHp),
        maxHp: this.p1.maxHp,
        energy: Math.round(this.p1.energy),
        maxEnergy: MAX_ENERGY,
        roundsWon: this.p1.roundsWon,
        comboCount: this.p1.comboCount,
        comboDamage: this.p1.comboDamage,
        action: this.p1.action,
        frozen: this.p1.frozenTimer > 0,
        lastMoveLabel: this.p1.lastMoveLabel,
        recentInputs: [...this.p1.recentGlyphs],
      },
      p2: {
        fighterId: this.p2.fighterId,
        name: FIGHTERS[this.p2.fighterId].name,
        hp: this.p2.hp,
        displayHp: Math.round(this.p2.displayHp),
        maxHp: this.p2.maxHp,
        energy: Math.round(this.p2.energy),
        maxEnergy: MAX_ENERGY,
        roundsWon: this.p2.roundsWon,
        comboCount: this.p2.comboCount,
        comboDamage: this.p2.comboDamage,
        action: this.p2.action,
        frozen: this.p2.frozenTimer > 0,
        lastMoveLabel: this.p2.lastMoveLabel,
        recentInputs: [...this.p2.recentGlyphs],
      },
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
      winnerSide: this.winnerSide,
      finisherTarget: this.finisherTarget,
      finisherTimeLeft: this.phase === 'FINISH_WINDOW' ? Math.max(0, this.phaseTimer) : 0,
      finisherExecuted: this.finisherExecuted,
      roundSummaryText: this.roundSummaryText,
    };
  }

  public emitHud() {
    this.callbacks.onHudUpdate(this.getHudSnapshot());
  }
}
