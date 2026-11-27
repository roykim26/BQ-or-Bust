import type { GameState } from '../types/game';
import type { WeatherKind } from './weather';

export type RendererMode = '3d' | 'classic';

export type GamePhase =
  | 'loading'
  | 'intro'
  | 'running'
  | 'settling'
  | 'event'
  | 'bonk'
  | 'finishing'
  | 'done';

export type QualityTier = 'high' | 'medium' | 'low';

export type FloaterTone = 'good' | 'bad' | 'warn' | 'info';

export type FinishPhotoStatus = 'idle' | 'ok' | 'fail';

export interface FloatingText {
  id: number;
  text: string;
  tone: FloaterTone;
}

export interface LiveTelemetry {
  mile: number;
  elapsedSec: number;
  projectedSec: number;
  stamina: number;
  giDistress: number;
  hype: number;
  segmentProgress: number;
  segmentFromMile: number;
  segmentToMile: number;
  segmentTimeLeftSec: number;
  strideSpm: number;
  phase: GamePhase;
  quality: QualityTier;
  fps: number;
  drawCalls: number;
  triangles: number;
  dpr: number;
  eventTitle: string | null;
  eventAutoChoice: string | null;
  eventRemainingSec: number;
  bonk: boolean;
  recovering: boolean;
  lane: number;
  paused: boolean;
  muted: boolean;
  photoPrompt: boolean;
  photoFlash: boolean;
  weather: WeatherKind;
  speedFactor: number;
  wallVignette: boolean;
  reducedMotion: boolean;
  finishPhoto: FinishPhotoStatus;
  audioState: string;
  sfxCount: number;
  floaters: FloatingText[];
}

export function createInitialTelemetry(state: GameState): LiveTelemetry {
  return {
    mile: state.currentMile,
    elapsedSec: state.elapsedTimeSec,
    projectedSec: state.elapsedTimeSec,
    stamina: state.stamina,
    giDistress: state.giDistress,
    hype: state.hype,
    segmentProgress: 0,
    segmentFromMile: state.currentMile,
    segmentToMile: state.currentMile,
    segmentTimeLeftSec: 0,
    strideSpm: 170,
    phase: 'loading',
    quality: 'medium',
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    dpr: 1,
    eventTitle: null,
    eventAutoChoice: null,
    eventRemainingSec: 0,
    bonk: false,
    recovering: false,
    lane: 1,
    paused: false,
    muted: false,
    photoPrompt: false,
    photoFlash: false,
    weather: 'clear',
    speedFactor: 0,
    wallVignette: false,
    reducedMotion: false,
    finishPhoto: 'idle',
    audioState: 'none',
    sfxCount: 0,
    floaters: [],
  };
}
