export type FighterId = 'ignis' | 'frostveil' | 'voltshogun' | 'terrakhan';

export type ElementType = 'flame' | 'cryo' | 'storm' | 'earth';

export type PlayMode = '2p' | 'cpu';

export type CpuDifficulty = 'novice' | 'veteran' | 'grandmaster';

export type GamePhase =
  | 'CHARACTER_SELECT'
  | 'ROUND_INTRO'
  | 'FIGHTING'
  | 'FINISH_WINDOW'
  | 'FINISHER_CINEMATIC'
  | 'ROUND_OVER'
  | 'MATCH_OVER'
  | 'PAUSED';

export type FighterAction =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'jump'
  | 'block'
  | 'light'
  | 'heavy'
  | 'projectile'
  | 'special'
  | 'super'
  | 'breaker'
  | 'hitstun'
  | 'frozen'
  | 'dazed'
  | 'finisher_cast'
  | 'finisher_victim'
  | 'victory'
  | 'ko';

export interface MoveSpec {
  id: string;
  name: string;
  type: 'projectile' | 'special' | 'combo' | 'super' | 'finisher';
  p1Keys: string;
  p2Keys: string;
  sequenceHint: string;
  damage: number;
  meterCost: number;
  description: string;
}

export interface FighterProfile {
  id: FighterId;
  name: string;
  title: string;
  element: ElementType;
  portraitUrl: string;
  primaryColor: string;
  secondaryColor: string;
  inkHighlight: string;
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  powerScale: number;
  projectileName: string;
  specialName: string;
  superName: string;
  finisherName: string;
  finisherTagline: string;
  finisherP1Seq: [string, string, string];
  finisherP2Seq: [string, string, string];
  finisherSequenceLabels: {
    p1: string;
    p2: string;
  };
  moves: MoveSpec[];
}

export interface StagePreset {
  id: string;
  name: string;
  realm: string;
  imageUrl?: string;
  skyTop: string;
  skyBottom: string;
  accentColor: string;
  floorColor: string;
  geniePrompt: string;
}

export interface InputGlyph {
  id: number;
  symbol: string;
  time: number;
}

export interface FighterHudState {
  fighterId: FighterId;
  name: string;
  hp: number;
  displayHp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  roundsWon: number;
  comboCount: number;
  comboDamage: number;
  action: FighterAction;
  frozen: boolean;
  lastMoveLabel: string;
  recentInputs: InputGlyph[];
}

export interface HudSnapshot {
  phase: GamePhase;
  roundNumber: number;
  timerSeconds: number;
  p1: FighterHudState;
  p2: FighterHudState;
  bannerTitle: string;
  bannerSubtitle: string;
  winnerSide: 'p1' | 'p2' | null;
  finisherTarget: 'p1' | 'p2' | null;
  finisherTimeLeft: number;
  finisherExecuted: boolean;
  roundSummaryText: string;
}

export interface MatchStats {
  p1Name: string;
  p2Name: string;
  winnerName: string;
  winnerSide: 'p1' | 'p2';
  p1Rounds: number;
  p2Rounds: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
  p1SpecialsUsed: number;
  p2SpecialsUsed: number;
  finisherUsed: boolean;
  timestamp: number;
}

export type CompanionArtifactTab = 'forge' | 'world' | 'strategist' | 'shelf';

export type AspectRatioOption =
  | '1:1'
  | '2:3'
  | '3:2'
  | '3:4'
  | '4:3'
  | '9:16'
  | '16:9'
  | '21:9';

export interface SavedArtifact {
  id: string;
  kind: 'image' | 'strategy' | 'lore';
  title: string;
  subtitle: string;
  createdAt: number;
  imageUrl?: string;
  aspectRatio?: AspectRatioOption;
  textContent?: string;
  modelUsed?: string;
}
