import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Flag,
  RotateCcw,
  ScrollText,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { GameState, RaceLogEntry } from '../types/game';
import type { SubmittedRun } from '../services/api';
import { track } from '../services/analytics';
import { formatMile, formatPace, formatTime, getAveragePaceSec } from '../utils/formatters';
import { ensureFontsReady } from '../utils/fonts';
import {
  downloadShareCard,
  generateShareCard,
  type ShareCardData,
} from '../utils/shareCard';
import { AdSlot } from './AdSlot';
import { SiteFooter } from './FooterPages';

function shortDuration(seconds: number): string {
  const abs = Math.abs(Math.round(seconds));
  const minutes = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

const LOG_TONES: Record<RaceLogEntry['type'], string> = {
  info: 'text-slate-300',
  warning: 'text-amber-300',
  success: 'text-emerald-300',
  danger: 'text-red-300',
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white px-3 py-3">
      <p className="font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
        {label}
      </p>
      <p className="mt-1 font-mono text-sm font-bold text-ink">{value}</p>
    </div>
  );
}

interface ResultScreenProps {
  state: GameState;
  nickname: string;
  finishPhotoUrl?: string | null;
  submitted: SubmittedRun | null;
  submitOffline: boolean;
  restarting: boolean;
  onRunAgain: () => Promise<void>;
  onOpenLeaderboard: () => void;
  onToast: (message: string) => void;
  onNavigate: (path: string) => void;
}

export function ResultScreen({
  state,
  nickname,
  finishPhotoUrl = null,
  submitted,
  submitOffline,
  restarting,
  onRunAgain,
  onOpenLeaderboard,
  onToast,
  onNavigate,
}: ResultScreenProps) {
  const [cardUrl, setCardUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isBq = state.status === 'BQ_QUALIFIED';
  const isDnf = state.status === 'DNF';
  const beatTarget = state.beatTarget === true;
  /** Solid header for any outcome that reads as a win (BQ, goal met, or a DNF). */
  const isHighlight = isBq || beatTarget || isDnf;
  const shareStatus = isBq ? 'BQ_QUALIFIED' : isDnf ? 'DNF' : 'FINISHED';
  const avgPaceSec =
    getAveragePaceSec(state.elapsedTimeSec, state.currentMile) ?? state.archetype.basePaceSec;

  const headline = isBq
    ? 'BQ QUALIFIED!'
    : isDnf
      ? `DNF AT MILE ${formatMile(state.currentMile)}`
      : beatTarget
        ? 'GOAL MET!'
        : 'MARATHON FINISHED';

  const subline = isBq
    ? `You beat ${formatTime(state.targetTimeSec)} by ${shortDuration(state.targetTimeSec - state.elapsedTimeSec)}. Garmin remains unmoved.`
    : isDnf
      ? `You made it ${formatMile(state.currentMile)} miles before the wheels came off.`
      : beatTarget
        ? `You beat ${formatTime(state.targetTimeSec)} by ${shortDuration(state.targetTimeSec - state.elapsedTimeSec)}. Next: unlock the BQ brackets.`
        : `You missed ${formatTime(state.targetTimeSec)} by ${shortDuration(state.elapsedTimeSec - state.targetTimeSec)}. The marathon remains undefeated.`;

  const challengeLink = useMemo(() => {
    const url = new URL(window.location.href);
    if (url.pathname.startsWith('/r/')) url.pathname = '/';
    url.search = new URLSearchParams({ seed: state.seed }).toString();
    url.hash = '';
    return url.toString();
  }, [state.seed]);

  const cardData = useMemo<ShareCardData>(
    () => ({
      nickname,
      seed: state.seed,
      status: shareStatus,
      distanceMiles: state.currentMile,
      elapsedSec: state.elapsedTimeSec,
      avgPaceSec,
      garminStatus: state.garminStatus,
      shoe: state.archetype.startingShoe,
      epitaph: state.epitaph || 'No thoughts. Just miles.',
      dateLabel: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
    }),
    [nickname, state, shareStatus, avgPaceSec],
  );

  useEffect(() => {
    let cancelled = false;

    const render = async () => {
      try {
        if (document.fonts?.ready) {
          await document.fonts.ready.catch(() => undefined);
        }
      } catch {
        // Font loading is best-effort; fall back to system fonts.
      }
      // Canvas does not re-render on font swap, so make sure Archivo / IBM Plex
      // Mono are actually usable before drawing the card.
      await ensureFontsReady();

      const photo = finishPhotoUrl ? await loadImage(finishPhotoUrl) : null;
      if (cancelled) return;

      try {
        setCardUrl(generateShareCard(cardData, photo));
      } catch {
        setCardUrl(null);
      }
    };

    void render();

    return () => {
      cancelled = true;
    };
  }, [cardData, finishPhotoUrl]);

  const handleCopy = async () => {
    track('share_open', { channel: 'challenge_link' });
    const success = await copyText(challengeLink);
    if (success) {
      setCopied(true);
      onToast('Challenge link copied.');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      onToast('Could not copy automatically. Select the link below.');
    }
  };

  const handleDownload = () => {
    if (!cardUrl) {
      onToast('Share card is still rendering.');
      return;
    }
    const safeName = (nickname || 'runner').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
    track('share_download', { channel: 'image' });
    downloadShareCard(cardUrl, `bq-or-bust-${safeName}.png`);
    onToast('Share card downloaded.');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className={`relative overflow-hidden border-b-2 border-ink px-5 pb-6 pt-7 ${
          isBq || beatTarget ? 'bg-strava text-white' : isDnf ? 'bg-ink text-white' : 'bg-white text-ink'
        }`}
      >
        <div className="caution-stripes absolute inset-x-0 top-0 h-1.5" />
        <div
          className={`absolute -right-16 top-8 h-48 w-48 rotate-12 ${
            isHighlight ? 'bg-white/10' : 'bg-strava/10'
          }`}
        />

        <div className="relative">
          <div
            className={`flex items-center gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.18em] ${
              isHighlight ? 'text-white/75' : 'text-orange-700'
            }`}
          >
            {isDnf ? <XCircle className="h-3.5 w-3.5" /> : <Flag className="h-3.5 w-3.5" />}
            Official-ish result // seed {state.seed}
          </div>

          <h1 className="mt-3 text-[40px] font-black leading-[0.9] tracking-[-0.04em]">
            {headline}
          </h1>

          <p className={`mt-3 max-w-sm text-sm leading-relaxed ${isHighlight ? 'text-white/80' : 'text-slate-500'}`}>
            {subline}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] ${
                isHighlight
                  ? 'border-white/30 bg-white/10 text-white'
                  : 'border-slate-300 bg-slate-50 text-slate-600'
              }`}
            >
              Garmin: {state.garminStatus}
            </span>
            {submitted && (
              <span
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] ${
                  isHighlight
                    ? 'border-white/30 bg-white/10 text-white'
                    : 'border-slate-300 bg-slate-50 text-slate-600'
                }`}
              >
                <Trophy className="h-3 w-3" />
                {submitted.rank ? `#${submitted.rank} today` : 'Run logged'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-5 px-4 py-5">
        <div className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200">
          <StatCell label={isDnf ? 'Elapsed time' : 'Finish time'} value={formatTime(state.elapsedTimeSec)} />
          <StatCell label="Avg pace" value={state.currentMile > 0 ? formatPace(avgPaceSec) : '—'} />
          <StatCell label="Stamina left" value={`${Math.round(state.stamina)} / 100`} />
          <StatCell label="Hype" value={String(state.hype)} />
          <StatCell label="Porta stops" value={`${state.portaPottyCount} / 3`} />
          <StatCell label="Events survived" value={String(state.usedEventIds.length)} />
        </div>

        <blockquote className="border-l-4 border-strava bg-white px-4 py-3">
          <p className="text-lg font-bold italic leading-snug text-ink">&ldquo;{state.epitaph}&rdquo;</p>
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-400">
            Gear // {state.archetype.startingShoe}
          </p>
        </blockquote>

        <details className="group border-2 border-ink bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
            <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">
              <ScrollText className="h-3.5 w-3.5" />
              Race log // {state.logs.length} entries
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <div className="max-h-72 overflow-y-auto border-t-2 border-ink bg-ink p-3 font-mono text-[11px] leading-relaxed text-slate-300">
            {state.logs.length === 0 ? (
              <p className="text-slate-500">No entries logged.</p>
            ) : (
              state.logs.map((entry, index) => (
                <div
                  key={`${entry.mile}-${index}-${entry.title}`}
                  className="border-b border-slate-800 py-2 first:pt-0 last:border-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="bg-white/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-slate-300">
                      MI {formatMile(entry.mile)}
                    </span>
                    <span className={`font-bold ${LOG_TONES[entry.type]}`}>{entry.title}</span>
                  </div>
                  <p className="mt-1 break-words text-slate-400">{entry.message}</p>
                </div>
              ))
            )}
          </div>
        </details>

        {submitOffline && state.mode === 'daily' && (
          <p className="border border-amber-200 bg-amber-50 px-3 py-2 font-mono text-[10px] leading-relaxed text-amber-800">
            Leaderboard unavailable right now. Your challenge link still works.
          </p>
        )}

        <section>
          <div className="flex items-end justify-between gap-2">
            <h2 className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              Share card // 1080 × 1350
            </h2>
            <span className="font-mono text-[9px] uppercase tracking-wide text-slate-400">
              PNG
            </span>
          </div>

          <div className="mt-2 border-2 border-ink bg-white p-2 shadow-hard">
            {cardUrl ? (
              <img
                src={cardUrl}
                alt={`BQ or Bust result card for ${nickname}: ${headline}`}
                className="block w-full"
              />
            ) : (
              <div className="aspect-[1080/1350] w-full animate-pulse bg-slate-100" />
            )}
          </div>
          <p className="mt-2 font-mono text-[9px] leading-relaxed text-slate-400">
            Strava-parody activity card. On iOS, long-press the preview to save it.
          </p>
        </section>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex w-full items-center justify-center gap-2 border-2 border-ink bg-strava px-4 py-3.5 text-white shadow-hard transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Download className="h-4 w-4" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
              Download share card
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex w-full items-center justify-center gap-2 border-2 border-ink bg-white px-4 py-3 text-ink transition-colors hover:bg-orange-50"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
              {copied ? 'Challenge link copied' : 'Copy challenge link'}
            </span>
          </button>

          <div className="border border-slate-200 bg-white px-3 py-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-slate-400">
              Anyone with this link gets your exact course
            </p>
            <p className="mt-1 break-all font-mono text-[10px] text-slate-600">{challengeLink}</p>
          </div>

          {state.mode === 'daily' && (
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex w-full items-center justify-center gap-2 border-2 border-ink bg-ink px-4 py-3 text-white transition-colors hover:bg-slate-800"
            >
              <Trophy className="h-4 w-4" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                View daily leaderboard
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void onRunAgain()}
            disabled={restarting}
            className="flex w-full items-center justify-center gap-2 border-2 border-slate-300 bg-slate-50 px-4 py-3 text-slate-700 transition-colors hover:border-ink hover:text-ink disabled:cursor-wait disabled:opacity-60"
          >
            <RotateCcw className={`h-4 w-4 ${restarting ? 'animate-spin' : ''}`} />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
              {restarting ? 'Loading next race...' : 'Run again'}
            </span>
          </button>
        </div>

        <AdSlot position="bottom" />
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
