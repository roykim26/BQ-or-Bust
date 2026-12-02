export type GameMode = 'standard' | 'daily';

export type EffortLevel = 'zone2' | 'steady' | 'send_it';

export type RunStatus = 'IDLE' | 'RUNNING' | 'BONK_RESCUE' | 'FINISHED' | 'BQ_QUALIFIED' | 'DNF';

export type GarminStatus = 'UNPRODUCTIVE' | 'STRAINED' | 'RECOVERY' | 'PEAKING';

export interface Archetype {
  id: string;
  name: string;
  tagline: string;
  basePaceSec: number;
  maxStamina: number;
  giResistance: number;
  startingShoe: string;
}

export interface RaceLogEntry {
  mile: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'danger';
}

export interface RaceEventChoice {
  label: string;
  outcomeText: string;
  effects: {
    staminaDelta?: number;
    giDelta?: number;
    timeDeltaSec?: number;
    hypeDelta?: number;
  };
}

export interface RaceEvent {
  id: string;
  minMile: number;
  maxMile: number;
  title: string;
  description: string;
  choices: RaceEventChoice[];
}

export interface SegmentPlan {
  stepIndex: number;
  fromMile: number;
  toMile: number;
  segmentMiles: number;
  effort: EffortLevel;
  paceSecPerMile: number;
  segmentTimeSec: number;
  staminaDrain: number;
  giGain: number;
  hypeGain: number;
  wallActive: boolean;
}

export interface SegmentPerformance {
  /** 所有命中，用于时间惩罚 */
  hits: number;
  /** 造成体力损失的命中（水坑不计） */
  staminaHits: number;
  waterPickups: number;
  gelPickups: number;
  photoPosed: boolean;
  portaEntered: boolean;
}

export interface PerformanceDelta {
  timeDeltaSec: number;
  staminaDelta: number;
  giDelta: number;
  hypeDelta: number;
}

export interface GameState {
  seed: string;
  mode: GameMode;
  stepIndex: number;
  currentMile: number;
  targetTimeSec: number;
  elapsedTimeSec: number;
  stamina: number;
  giDistress: number;
  hype: number;
  effort: EffortLevel;
  archetype: Archetype;
  adReviveUsed: boolean;
  portaPottyCount: number;
  status: RunStatus;
  logs: RaceLogEntry[];
  currentEvent: RaceEvent | null;
  epitaph: string;
  garminStatus: GarminStatus;
  usedEventIds: string[];
  /**
   * Whether the runner beat the selected goal time. Only meaningful once the race
   * is over — `status` stays FINISHED when a soft goal was met, so the result
   * screen needs this to say "you beat your goal" without implying a BQ.
   */
  beatTarget: boolean;
}

/**
 * Payload injected by the server on `/r/:id` so the SPA can show a
 * "Challenge this run" banner without an extra request.
 */
export interface SharedRun {
  id: string;
  seed: string;
  mode: GameMode;
  nickname: string;
  status: 'BQ_QUALIFIED' | 'FINISHED' | 'DNF';
  distanceMiles: number;
  finishTimeSec: number;
  hype: number;
  garminStatus: GarminStatus;
  epitaph: string;
  archetypeId: string;
  shoe: string;
  createdAt?: string;
}

/**
 * One decision the player made. The server re-runs the race from the seed plus
 * this list, so a submitted score is never trusted on its own.
 */
export type RunAction =
  | { kind: 'segment'; effort: EffortLevel; performance: SegmentPerformance | null }
  | { kind: 'choice'; index: number }
  | { kind: 'revive' }
  | { kind: 'decline' };