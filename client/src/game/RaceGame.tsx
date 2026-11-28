import { useEffect, useRef, useState } from 'react';
import type { RaceSession } from '../engine/simulator';
import type { GameState } from '../types/game';
import { GameController } from './controller';
import { GameHud } from './ui/GameHud';
import { GameLoading } from './ui/GameLoading';
import type { WeatherKind } from './weather';

export interface RaceGameProps {
  session: RaceSession;
  state: GameState;
  weather: WeatherKind;
  onState: (state: GameState) => void;
  onReady: () => void;
  onFailure: (error: Error) => void;
  onFinishSequenceEnd: () => void;
  onFinishPhoto: (dataUrl: string | null) => void;
  onEventChoice?: (eventId: string, choiceIndex: number, timedOut: boolean, mile: number) => void;
}

export default function RaceGame({
  session,
  state,
  weather,
  onState,
  onReady,
  onFailure,
  onFinishSequenceEnd,
  onFinishPhoto,
  onEventChoice,
}: RaceGameProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameController | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let controller: GameController | null = null;
    try {
      controller = new GameController(host, session, weather, {
        onState,
        onReady: () => {
          setReady(true);
          onReady();
        },
        onFailure,
        onFinishSequenceEnd,
        onFinishPhoto,
        onEventChoice,
      });
      controllerRef.current = controller;
      controller.start();
    } catch (error) {
      controller?.dispose();
      controllerRef.current = null;
      onFailure(error instanceof Error ? error : new Error(String(error)));
    }

    return () => {
      controllerRef.current = null;
      controller?.dispose();
    };
  }, [session, weather, onState, onReady, onFailure, onFinishSequenceEnd, onFinishPhoto, onEventChoice]);

  useEffect(() => {
    controllerRef.current?.syncState(state);
  }, [state]);

  return (
    <div className="game-root">
      <div ref={hostRef} className="absolute inset-0" style={{ touchAction: 'none' }} />
      <div className="game-vignette" />
      {ready && controllerRef.current ? (
        <GameHud controller={controllerRef.current} state={state} />
      ) : (
        <div className="absolute inset-0 z-30">
          <GameLoading message="BUILDING THE COURSE" />
        </div>
      )}
    </div>
  );
}
