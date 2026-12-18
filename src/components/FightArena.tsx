import { useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { FIGHTER_LIST, FIGHTERS, STAGE_PRESETS } from '../data/fighters';
import { ARENA_HEIGHT, ARENA_WIDTH, CombatEngine } from '../engine/combatEngine';
import { renderCombatScene } from '../engine/comicRenderer';
import { soundEngine } from '../engine/sound';
import type {
  CpuDifficulty,
  FighterId,
  HudSnapshot,
  MatchStats,
  PlayMode,
  StagePreset,
} from '../types/game';
import { DynamicHud } from './DynamicHud';
import { FighterAvatar } from './FighterAvatar';
import { MoveListModal } from './MoveListModal';

interface FightArenaProps {
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  customStageUrl: string | null;
  customStageName: string | null;
  keyboardLockedByExternal: boolean;
  roundPulseBanner: string | null;
  onRoundFinished: (summary: {
    p1Name: string;
    p2Name: string;
    winnerName: string;
    roundStats: string;
  }) => void;
  onMatchFinished: (stats: MatchStats) => void;
}

export function FightArena({
  p1Fighter,
  p2Fighter,
  onSelectP1,
  onSelectP2,
  customStageUrl,
  customStageName,
  keyboardLockedByExternal,
  roundPulseBanner,
  onRoundFinished,
  onMatchFinished,
}: FightArenaProps) {
  const [playMode, setPlayMode] = useState<PlayMode>('2p');
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('veteran');
  const [selectedStageId, setSelectedStageId] = useState<string>(STAGE_PRESETS[0].id);
  const [muted, setMuted] = useState(false);
  const [moveListOpen, setMoveListOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);

  const onRoundRef = useRef(onRoundFinished);
  const onMatchRef = useRef(onMatchFinished);
  onRoundRef.current = onRoundFinished;
  onMatchRef.current = onMatchFinished;

  // Build active stage object (including custom Art Forge equipped stage!)
  const activeStage: StagePreset =
    selectedStageId === 'custom_forge' && customStageUrl
      ? {
          id: 'custom_forge',
          name: customStageName || 'Custom Art Forge Arena',
          realm: 'Art Forge',
          imageUrl: customStageUrl,
          skyTop: '#12151E',
          skyBottom: '#1D2230',
          accentColor: '#E11D48',
          floorColor: '#1E222D',
          geniePrompt:
            'First-person view stepping forward through a custom cel-shaded comic martial arts arena.',
        }
      : STAGE_PRESETS.find((s) => s.id === selectedStageId) ?? STAGE_PRESETS[0];

  // Auto-select custom stage when user clicks "Equip as Fight Stage"
  useEffect(() => {
    if (customStageUrl) {
      setSelectedStageId('custom_forge');
    }
  }, [customStageUrl]);

  // Preload active stage backdrop image cleanly
  useEffect(() => {
    if (!activeStage.imageUrl) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = activeStage.imageUrl;
    img.onload = () => {
      bgImgRef.current = img;
    };
    img.onerror = () => {
      bgImgRef.current = null;
    };
  }, [activeStage.imageUrl]);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const tmp = new CombatEngine(p1Fighter, p2Fighter, { onHudUpdate: () => {} });
    return tmp.getHudSnapshot();
  });

  // Initialize CombatEngine once & run 60fps requestAnimationFrame loop
  useEffect(() => {
    const engine = new CombatEngine(p1Fighter, p2Fighter, {
      onHudUpdate: (snap) => setHud(snap),
      onRoundFinished: (summary) => onRoundRef.current(summary),
      onMatchFinished: (stats) => onMatchRef.current(stats),
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      engine.step(dt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderCombatScene(ctx, engine, stageRef.current, bgImgRef.current);
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      engine.clearInputs();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stageRef = useRef<StagePreset>(activeStage);
  stageRef.current = activeStage;

  // Global keyboard handler — respects text input focus & Genie 4 live world lock
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (keyboardLockedByExternal || moveListOpen || isTypingTarget(e.target)) return;
      const engine = engineRef.current;
      if (!engine) return;

      if (e.key === 'Escape') {
        engine.togglePause();
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) &&
        engine.phase !== 'CHARACTER_SELECT'
      ) {
        e.preventDefault();
      }

      engine.handleKeyDown(e.key);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.key);
    };

    const onBlur = () => {
      engineRef.current?.clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [keyboardLockedByExternal, moveListOpen]);

  const handleStartMatch = () => {
    engineRef.current?.startMatch(p1Fighter, p2Fighter, playMode, cpuDifficulty);
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
  };

  const handleBackToSelect = () => {
    engineRef.current?.setPhase('CHARACTER_SELECT');
  };

  const p1Profile = FIGHTERS[p1Fighter];
  const p2Profile = FIGHTERS[p2Fighter];

  return (
    <section className="flex flex-col h-full min-h-0 bg-[#0D0F14] select-none">
      {/* Arena Utility Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#151923] border-b border-[#2B3245]">
        <div className="flex items-center gap-3 flex-wrap">
          {/* 2P vs CPU Mode Selector */}
          <div className="flex items-center bg-[#0D0F14] p-0.5 border border-[#2B3245]">
            <button
              type="button"
              onClick={() => setPlayMode('2p')}
              className={`px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                playMode === '2p'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
              }`}
            >
              2P Versus
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('cpu')}
              className={`px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                playMode === 'cpu'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
              }`}
            >
              1P vs CPU
            </button>
          </div>

          {playMode === 'cpu' && (
            <select
              aria-label="CPU Difficulty"
              value={cpuDifficulty}
              onChange={(e) => setCpuDifficulty(e.target.value as CpuDifficulty)}
              className="px-2.5 py-1 text-xs font-medium bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#E11D48]"
            >
              <option value="novice">Novice CPU</option>
              <option value="veteran">Veteran CPU</option>
              <option value="grandmaster">Grandmaster CPU</option>
            </select>
          )}

          {/* Stage Selector */}
          <select
            aria-label="Battle Stage"
            value={selectedStageId}
            onChange={(e) => setSelectedStageId(e.target.value)}
            className="px-2.5 py-1 text-xs font-medium bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#E11D48] max-w-[190px] truncate"
          >
            {STAGE_PRESETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            {customStageUrl && (
              <option value="custom_forge">{customStageName || 'Equipped Art Forge Stage'}</option>
            )}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMoveListOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245] transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Move List
          </button>

          {hud.phase !== 'CHARACTER_SELECT' && (
            <>
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245] transition-colors whitespace-nowrap shrink-0"
              >
                {hud.phase === 'PAUSED' ? (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleBackToSelect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Roster
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            className="flex h-8 w-8 items-center justify-center bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245] transition-colors shrink-0"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#9BA3B8]" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Stage Viewport */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden comic-halftone">
        <div className="relative w-full max-w-[1160px] aspect-video max-h-full bg-[#090B10] comic-frame overflow-hidden">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            className="block w-full h-full object-contain"
          />

          {/* Top Dynamic HUD during active rounds */}
          {hud.phase !== 'CHARACTER_SELECT' && <DynamicHud hud={hud} />}

          {/* Character Select Overlay */}
          {hud.phase === 'CHARACTER_SELECT' && (
            <div className="absolute inset-0 z-20 flex flex-col justify-between bg-[#0D0F14]/92 p-4 sm:p-6 overflow-y-auto">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-4xl sm:text-5xl leading-none tracking-wide text-[#F4F1EA]">
                    CHOOSE YOUR WARRIORS
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-[#9BA3B8]">
                    {playMode === '2p'
                      ? '2-Player Shared Keyboard Versus · Best of 3 Rounds'
                      : `1-Player Sparring vs ${cpuDifficulty} CPU · Best of 3 Rounds`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="px-6 py-2.5 bg-[#E11D48] text-white font-display text-2xl tracking-wider hover:bg-[#BE123C] transition-colors border-2 border-[#07080B] shadow-[4px_4px_0_#07080B] whitespace-nowrap shrink-0"
                >
                  START FIGHT
                </button>
              </div>

              {/* 4 Elemental Warriors Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-3">
                {FIGHTER_LIST.map((f) => {
                  const isP1 = p1Fighter === f.id;
                  const isP2 = p2Fighter === f.id;
                  return (
                    <div
                      key={f.id}
                      className="flex flex-col bg-[#151923] border-2 border-[#07080B] overflow-hidden"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-[#090B10]">
                        <FighterAvatar fighter={f} className="w-full h-full border-0" />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2">
                          <div className="font-display text-2xl leading-none text-[#F4F1EA]">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-[#CBD5E1] truncate">{f.title}</div>
                        </div>
                      </div>

                      <div className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="text-[11px] text-[#9BA3B8] space-y-0.5 leading-snug">
                          <div className="truncate">
                            <span className="text-[#F4F1EA] font-medium">Proj:</span>{' '}
                            {f.projectileName}
                          </div>
                          <div className="truncate">
                            <span className="text-[#F4F1EA] font-medium">Spec:</span>{' '}
                            {f.specialName}
                          </div>
                          <div className="truncate">
                            <span className="text-[#E11D48] font-medium">Finisher:</span>{' '}
                            {f.finisherName}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onSelectP1(f.id)}
                            className={`py-1.5 text-xs font-semibold transition-colors ${
                              isP1
                                ? 'bg-[#E11D48] text-white'
                                : 'bg-[#0D0F14] text-[#CBD5E1] hover:bg-[#1D2230] border border-[#2B3245]'
                            }`}
                          >
                            {isP1 ? 'P1 Locked' : 'Set P1'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectP2(f.id)}
                            className={`py-1.5 text-xs font-semibold transition-colors ${
                              isP2
                                ? 'bg-[#0284C7] text-white'
                                : 'bg-[#0D0F14] text-[#CBD5E1] hover:bg-[#1D2230] border border-[#2B3245]'
                            }`}
                          >
                            {isP2 ? 'P2 Locked' : playMode === 'cpu' ? 'Set CPU' : 'Set P2'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Matchup Summary Line */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2B3245] text-xs text-[#9BA3B8]">
                <div>
                  <span className="text-[#E11D48] font-semibold">P1 {p1Profile.name}</span>
                  <span className="mx-2 text-[#4B556B]">vs</span>
                  <span className="text-[#38BDF8] font-semibold">
                    {playMode === 'cpu' ? 'CPU' : 'P2'} {p2Profile.name}
                  </span>
                </div>
                <div>
                  Stage: <span className="text-[#F4F1EA]">{activeStage.name}</span>
                </div>
              </div>
            </div>
          )}

          {/* Round Intro / Finish Them / Finisher Cinematic Banners */}
          {(hud.phase === 'ROUND_INTRO' ||
            hud.phase === 'FINISH_WINDOW' ||
            hud.phase === 'FINISHER_CINEMATIC' ||
            hud.phase === 'ROUND_OVER') &&
            hud.bannerTitle && (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-6">
                <div
                  className="font-display text-6xl sm:text-7xl leading-none tracking-wider"
                  style={{
                    color:
                      hud.phase === 'FINISH_WINDOW' || hud.phase === 'FINISHER_CINEMATIC'
                        ? '#E11D48'
                        : '#F4F1EA',
                    textShadow: '4px 4px 0 #07080B, -2px -2px 0 #07080B',
                  }}
                >
                  {hud.bannerTitle}
                </div>
                {hud.bannerSubtitle && (
                  <div className="mt-2 px-4 py-1.5 bg-[#0D0F14]/90 border-2 border-[#07080B] font-mono text-xs sm:text-sm text-[#F59E0B]">
                    {hud.bannerSubtitle}
                  </div>
                )}
                {hud.phase === 'FINISH_WINDOW' && (
                  <div className="mt-3 w-56 h-2 bg-[#0D0F14] border border-[#07080B] overflow-hidden">
                    <div
                      className="h-full bg-[#E11D48] transition-all duration-75"
                      style={{ width: `${(hud.finisherTimeLeft / 5) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            )}

          {/* Paused Overlay */}
          {hud.phase === 'PAUSED' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/75 gap-4">
              <div className="font-display text-6xl tracking-wider text-[#F4F1EA]">PAUSED</div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="px-5 py-2 bg-[#E11D48] text-white text-sm font-semibold hover:bg-[#BE123C] transition-colors"
                >
                  Resume Match
                </button>
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="px-5 py-2 bg-[#1D2230] text-[#F4F1EA] text-sm font-semibold hover:bg-[#2B3245] transition-colors"
                >
                  Restart Round
                </button>
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="px-5 py-2 bg-[#1D2230] text-[#F4F1EA] text-sm font-semibold hover:bg-[#2B3245] transition-colors"
                >
                  Character Select
                </button>
              </div>
            </div>
          )}

          {/* Match Over Overlay */}
          {hud.phase === 'MATCH_OVER' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0D0F14]/88 p-6 text-center">
              <div
                className="font-display text-6xl sm:text-7xl leading-none tracking-wider text-[#F59E0B]"
                style={{ textShadow: '4px 4px 0 #07080B' }}
              >
                {hud.bannerTitle}
              </div>
              <p className="mt-2 font-mono text-sm text-[#F4F1EA]">{hud.bannerSubtitle}</p>

              {roundPulseBanner && (
                <p className="mt-4 max-w-lg px-4 py-3 bg-[#151923] border border-[#2B3245] text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  {roundPulseBanner}
                </p>
              )}

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="px-6 py-2.5 bg-[#E11D48] text-white font-semibold text-sm hover:bg-[#BE123C] transition-colors whitespace-nowrap"
                >
                  Play Again
                </button>
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="px-6 py-2.5 bg-[#1D2230] text-[#F4F1EA] font-semibold text-sm hover:bg-[#2B3245] transition-colors whitespace-nowrap"
                >
                  Change Fighters
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact Controls Strip & Fast Announcer Ticker */}
      <div className="px-4 py-2 bg-[#151923] border-t border-[#2B3245] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9BA3B8]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="text-[#E11D48]">P1</strong> WASD Move · F/G Strike · H Block ·{' '}
            <strong className="text-[#F59E0B]">R Proj · T Special · Y Super/Finish</strong>
          </span>
          <span>
            <strong className="text-[#38BDF8]">{playMode === 'cpu' ? 'CPU' : 'P2'}</strong>{' '}
            {playMode === 'cpu'
              ? `Automated (${cpuDifficulty})`
              : 'Arrows Move · J/K Strike · L Block · U Proj · I Special · O Super/Finish'}
          </span>
        </div>

        <div className="text-[#CBD5E1] truncate max-w-md">
          {keyboardLockedByExternal
            ? 'Arena keys paused while Genie 4 World is active'
            : roundPulseBanner || 'Combos: ↓→+Light (Proj) · ←→+Heavy (Special) · ↓↓+Special (EX)'}
        </div>
      </div>

      <MoveListModal
        open={moveListOpen}
        initialFighterId={p1Fighter}
        onClose={() => setMoveListOpen(false)}
      />
    </section>
  );
}
