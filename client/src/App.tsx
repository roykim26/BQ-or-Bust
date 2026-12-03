import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BonkRescueModal } from './components/BonkRescueModal';
import { FOOTER_PAGE_KINDS, FooterPage, GlossaryTermPage, resolveGlossaryTerm } from './components/FooterPages';
import { LeaderboardModal } from './components/LeaderboardModal';
import { RaceScreen } from './components/RaceScreen';
import { ResultScreen } from './components/ResultScreen';
import {
  DEFAULT_GOAL_ID,
  GOAL_OPTIONS,
  SetupScreen,
  randomNickname,
  randomSeed,
  type SetupConfig,
} from './components/SetupScreen';
import { ARCHETYPES } from './data/archetypes';
import {
  advanceSegment,
  createRace,
  declineBonkRevive,
  isRaceOver,
  resolveEventChoice,
  reviveFromBonk,
  setEffort,
  type RaceSession,
} from './engine/simulator';
import { GameErrorBoundary } from './game/GameErrorBoundary';
import { unlockAudio } from './game/audio';
import type { RendererMode } from './game/types';
import { weatherFromDaily, weatherFromSeed, type WeatherKind } from './game/weather';
import { GameLoading } from './game/ui/GameLoading';
import { supportsWebGL2 } from './game/webgl';
import { getLastRewardSource, initAds, showInterstitial, showRewardedAd } from './services/adService';
import { initAnalytics, track, trackPageView } from './services/analytics';
import {
  getDaily,
  getFallbackDaily,
  submitRun,
  type DailyInfo,
  type SubmittedRun,
} from './services/api';
import type { EffortLevel, GameState, SharedRun } from './types/game';
import { markFinishedOnce, readProgress } from './services/progress';
import { applyRouteMeta, resolveRouteMeta } from './utils/seo';

type Screen = 'setup' | 'race' | 'result';

const RaceGame = lazy(() => import('./game/RaceGame'));

function detectRendererMode(): RendererMode {
  const params = new URLSearchParams(window.location.search);
  if (params.get('classic') === '1') return 'classic';
  if (import.meta.env.VITE_DISABLE_3D === '1') return 'classic';
  return supportsWebGL2() ? '3d' : 'classic';
}

function readStoredNickname(): string {
  try {
    return (localStorage.getItem('bqb:nickname') ?? '').slice(0, 20);
  } catch {
    return '';
  }
}

function readInitialSeed(): string {
  const seed = new URLSearchParams(window.location.search).get('seed')?.trim();
  return seed ? seed.slice(0, 32) : randomSeed();
}

function createInitialConfig(): SetupConfig {
  return {
    mode: 'standard',
    nickname: readStoredNickname() || randomNickname(),
    goalId: DEFAULT_GOAL_ID,
    archetypeId: ARCHETYPES[1].id,
    seed: readInitialSeed(),
  };
}

export default function App() {
  const [config, setConfig] = useState<SetupConfig>(createInitialConfig);
  const [screen, setScreen] = useState<Screen>('setup');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [daily, setDaily] = useState<DailyInfo | null>(null);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedRun | null>(null);
  const [submitOffline, setSubmitOffline] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [path, setPath] = useState(() => window.location.pathname);
  const [challengeSeed] = useState(
    () => new URLSearchParams(window.location.search).get('seed')?.trim() || null,
  );
  const [sharedRun] = useState<SharedRun | null>(() => window.__SHARED_RUN__ ?? null);
  const [rendererMode, setRendererMode] = useState<RendererMode>(() => detectRendererMode());
  const [raceWeather, setRaceWeather] = useState<WeatherKind>('clear');
  const [finishSequenceDone, setFinishSequenceDone] = useState(true);

  const sessionRef = useRef<RaceSession | null>(null);
  const raceNicknameRef = useRef('');
  const submittedRunRef = useRef(false);
  const finishPhotoRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const race3dReadyRef = useRef(false);
  const initialRendererRef = useRef(rendererMode);
  const rendererModeRef = useRef(rendererMode);
  const previousStatusRef = useRef<GameState['status'] | null>(null);
  const bonkCountRef = useRef(0);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const handleRendererFailure = useCallback(() => {
    setRendererMode('classic');
    setFinishSequenceDone(true);
    showToast('3D unavailable — classic text mode active.');
  }, [showToast]);

  const handleFinishSequenceEnd = useCallback(() => {
    setFinishSequenceDone(true);
  }, []);

  const handleFinishPhoto = useCallback((dataUrl: string | null) => {
    finishPhotoRef.current = dataUrl;
  }, []);

  const handleRace3dReady = useCallback(() => {
    race3dReadyRef.current = true;
  }, []);

  const loadDaily = useCallback(async () => {
    setDailyLoading(true);
    const info = await getDaily();
    setDaily(info);
    setDailyLoading(false);
  }, []);

  useEffect(() => {
    initAds();
    initAnalytics({ renderer: initialRendererRef.current });
    void loadDaily();
  }, [loadDaily]);

  useEffect(() => {
    trackPageView(path);
  }, [path]);

  useEffect(() => {
    rendererModeRef.current = rendererMode;
  }, [rendererMode]);

  useEffect(() => {
    const status = gameState?.status ?? null;
    if (status === 'BONK_RESCUE' && previousStatusRef.current !== 'BONK_RESCUE') {
      bonkCountRef.current += 1;
      track('bonk_shown', {
        mile: Number((gameState?.currentMile ?? 0).toFixed(1)),
        occurrence: bonkCountRef.current,
        stamina: Math.round(gameState?.stamina ?? 0),
      });
    }
    previousStatusRef.current = status;
  }, [gameState]);

  useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    applyRouteMeta(resolveRouteMeta(path));
  }, [path]);

  useEffect(() => {
    if (screen !== 'race' || rendererMode !== '3d') return;
    race3dReadyRef.current = false;
    const timer = window.setTimeout(() => {
      if (race3dReadyRef.current) return;
      setRendererMode('classic');
      showToast('3D took too long — classic text mode active.');
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [screen, rendererMode, showToast]);

  useEffect(() => {
    const name = config.nickname.trim();
    if (!name) return;
    try {
      localStorage.setItem('bqb:nickname', name);
    } catch {
      // Storage can be unavailable in private or restricted browsing modes.
    }
  }, [config.nickname]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo(0, 0);
  }, []);

  const updateConfig = useCallback((patch: Partial<SetupConfig>) => {
    setConfig((previous) => ({ ...previous, ...patch }));
  }, []);

  const finishAndSubmit = useCallback(
    async (state: GameState) => {
      if (submittedRunRef.current) return;
      submittedRunRef.current = true;

      const status =
        state.status === 'BQ_QUALIFIED' || state.status === 'DNF' ? state.status : 'FINISHED';

      // Finishing once (BQ or not) unlocks the BQ brackets on the setup screen.
      if (status !== 'DNF') markFinishedOnce();

      track('run_finish', {
        status,
        mode: state.mode,
        archetype_id: state.archetype.id,
        distance_miles: Number(state.currentMile.toFixed(2)),
        time_sec: Math.round(state.elapsedTimeSec),
        target_sec: Math.round(state.targetTimeSec),
        hype: Math.round(state.hype),
        garmin: state.garminStatus,
        used_revive: state.adReviveUsed,
        renderer: rendererModeRef.current,
      });

      // The server re-runs the race from the seed and these actions; it derives
      // status, distance and finish time itself and rejects anything that
      // does not reproduce.
      const result = await submitRun({
        seed: state.seed,
        mode: state.mode,
        nickname: raceNicknameRef.current || 'Anonymous Runner',
        archetypeId: state.archetype.id,
        targetTimeSec: state.targetTimeSec,
        actions: sessionRef.current?.actions ?? [],
      });

      if (result) {
        setSubmitted(result);
        setSubmitOffline(false);
        void loadDaily();
      } else {
        setSubmitted(null);
        setSubmitOffline(true);
      }
    },
    [loadDaily],
  );

  const applyState = useCallback(
    (next: GameState) => {
      setGameState(next);
      if (isRaceOver(next)) {
        void finishAndSubmit(next);
      }
    },
    [finishAndSubmit],
  );

  useEffect(() => {
    if (!gameState || !isRaceOver(gameState)) return;
    if (rendererMode === '3d' && !finishSequenceDone) return;
    setScreen('result');
    window.scrollTo(0, 0);
  }, [gameState, rendererMode, finishSequenceDone]);

  const startRace = useCallback(() => {
    unlockAudio();
    const nickname = config.nickname.trim().slice(0, 20) || randomNickname();
    const archetype = ARCHETYPES.find((item) => item.id === config.archetypeId) ?? ARCHETYPES[0];
    const goal = GOAL_OPTIONS.find((item) => item.id === config.goalId) ?? GOAL_OPTIONS[0];
    // A locked bracket can only be reached if the goal id was forced (hand-edited
    // storage, a stale tab). Fall back to the finishing target rather than
    // dropping a first-time player into a race they cannot survive.
    const resolvedGoal = goal.locked && !readProgress().finishedOnce ? GOAL_OPTIONS[0] : goal;
    const seed =
      config.mode === 'daily'
        ? daily?.seed ?? getFallbackDaily().seed
        : config.seed.trim() || randomSeed();
    const weather =
      config.mode === 'daily'
        ? weatherFromDaily(daily?.weather ?? getFallbackDaily().weather)
        : weatherFromSeed(seed);

    const session = createRace({
      seed,
      archetype,
      mode: config.mode,
      targetTimeSec: resolvedGoal.targetTimeSec,
    });

    sessionRef.current = session;
    raceNicknameRef.current = nickname;
    submittedRunRef.current = false;
    bonkCountRef.current = 0;
    previousStatusRef.current = session.state.status;

    track('race_start', {
      mode: config.mode,
      archetype_id: archetype.id,
      goal_sec: resolvedGoal.targetTimeSec,
      renderer: rendererModeRef.current,
    });

    setRaceWeather(weather);
    setFinishSequenceDone(false);
    finishPhotoRef.current = null;
    setSubmitted(null);
    setSubmitOffline(false);
    setGameState(session.state);
    setScreen('race');
    setConfig((previous) => ({ ...previous, nickname, seed }));

    const params = new URLSearchParams(window.location.search);
    params.set('seed', seed);
    const basePath = window.location.pathname.startsWith('/r/') ? '/' : window.location.pathname;
    window.history.replaceState({}, '', `${basePath}?${params.toString()}`);
    setPath(basePath);
    window.scrollTo(0, 0);
  }, [config, daily]);

  const handleEffort = (effort: EffortLevel) => {
    const session = sessionRef.current;
    if (!session) return;
    session.state = setEffort(session.state, effort);
    setGameState(session.state);
  };

  const handleAdvance = () => {
    const session = sessionRef.current;
    if (!session) return;
    applyState(advanceSegment(session));
  };

  const handleChoice = (index: number) => {
    const session = sessionRef.current;
    if (!session) return;
    const event = session.state.currentEvent;
    if (event) {
      track('event_choice', {
        event_id: event.id,
        choice_index: index,
        timed_out: false,
        mile: Number(session.state.currentMile.toFixed(1)),
        renderer: rendererModeRef.current,
      });
    }
    applyState(resolveEventChoice(session, index));
  };

  const handleGameEventChoice = useCallback(
    (eventId: string, choiceIndex: number, timedOut: boolean, mile: number) => {
      track('event_choice', {
        event_id: eventId,
        choice_index: choiceIndex,
        timed_out: timedOut,
        mile: Number(mile.toFixed(1)),
        renderer: '3d',
      });
    },
    [],
  );

  const handleRevive = async (): Promise<boolean> => {
    const session = sessionRef.current;
    if (!session) return false;

    const success = await showRewardedAd();
    const revived = success && sessionRef.current === session;
    track('bonk_revive', {
      success: revived,
      mile: Number(session.state.currentMile.toFixed(1)),
      reward_source: getLastRewardSource(),
    });
    if (!revived) return false;

    applyState(reviveFromBonk(session));
    return true;
  };

  const handleQuitBonk = () => {
    const session = sessionRef.current;
    if (!session) return;
    track('bonk_decline', { mile: Number(session.state.currentMile.toFixed(1)) });
    applyState(declineBonkRevive(session));
  };

  const handleRunAgain = async () => {
    track('run_again', { mode: gameState?.mode ?? config.mode });
    setRestarting(true);
    try {
      await showInterstitial();
    } finally {
      setRestarting(false);
      setScreen('setup');
      setGameState(null);
      sessionRef.current = null;
      submittedRunRef.current = false;
      finishPhotoRef.current = null;
      setFinishSequenceDone(true);
      setSubmitted(null);
      setSubmitOffline(false);
      window.scrollTo(0, 0);
      void loadDaily();
    }
  };

  const openLeaderboard = useCallback((source: string) => {
    track('leaderboard_open', { source });
    setLeaderboardOpen(true);
  }, []);

  const closeLeaderboard = () => {
    setLeaderboardOpen(false);
    void loadDaily();
  };

  const normalizedPath = path.replace(/\/+$/, '') || '/';
  const footerSlug = normalizedPath.startsWith('/') ? normalizedPath.slice(1) : '';
  const footerKind = FOOTER_PAGE_KINDS.find((kind) => kind === footerSlug);
  const glossaryTerm = resolveGlossaryTerm(normalizedPath);

  if (glossaryTerm) {
    return (
      <div className="min-h-screen bg-slate-100">
        <div className="mx-auto min-h-screen w-full max-w-md bg-slate-50 shadow-2xl">
          <GlossaryTermPage term={glossaryTerm} onNavigate={navigate} />
        </div>
      </div>
    );
  }

  if (footerKind) {
    return (
      <div className="min-h-screen bg-slate-100">
        <div className="mx-auto min-h-screen w-full max-w-md bg-slate-50 shadow-2xl">
          <FooterPage page={footerKind} onNavigate={navigate} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-slate-50 shadow-2xl">
        {screen === 'setup' || !gameState ? (
          <SetupScreen
            config={config}
            onChange={updateConfig}
            onStart={startRace}
            daily={daily}
            dailyLoading={dailyLoading}
            challengeSeed={challengeSeed}
            sharedRun={sharedRun}
            rendererMode={rendererMode}
            onOpenLeaderboard={() => openLeaderboard('setup')}
            onNavigate={navigate}
          />
        ) : screen === 'race' ? (
          rendererMode === '3d' && sessionRef.current ? (
            <GameErrorBoundary onError={handleRendererFailure}>
              <Suspense fallback={<GameLoading />}>
                <RaceGame
                  session={sessionRef.current}
                  state={gameState}
                  weather={raceWeather}
                  onState={applyState}
                  onReady={handleRace3dReady}
                  onFailure={handleRendererFailure}
                  onFinishSequenceEnd={handleFinishSequenceEnd}
                  onFinishPhoto={handleFinishPhoto}
                  onEventChoice={handleGameEventChoice}
                />
              </Suspense>
            </GameErrorBoundary>
          ) : (
            <RaceScreen
              state={gameState}
              onEffort={handleEffort}
              onAdvance={handleAdvance}
              onChoice={handleChoice}
              onNavigate={navigate}
            />
          )
        ) : (
          <ResultScreen
            state={gameState}
            nickname={raceNicknameRef.current || config.nickname}
            finishPhotoUrl={finishPhotoRef.current}
            submitted={submitted}
            submitOffline={submitOffline}
            restarting={restarting}
            onRunAgain={handleRunAgain}
            onOpenLeaderboard={() => openLeaderboard('result')}
            onToast={showToast}
            onNavigate={navigate}
          />
        )}

        <BonkRescueModal
          open={screen === 'race' && gameState?.status === 'BONK_RESCUE'}
          onRevive={handleRevive}
          onQuit={handleQuitBonk}
        />

        <LeaderboardModal
          open={leaderboardOpen}
          onClose={closeLeaderboard}
          highlightRunId={submitted?.id}
        />

        {toast && (
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
            <div
              role="status"
              aria-live="polite"
              className="border-2 border-ink bg-white px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-ink shadow-hard-orange"
            >
              {toast}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
