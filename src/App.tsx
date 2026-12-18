import { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical, Maximize2, Minimize2 } from 'lucide-react';
import { ArtForgeArtifact } from './components/ArtForgeArtifact';
import { ArtifactShelf } from './components/ArtifactShelf';
import { FightArena } from './components/FightArena';
import { GenieWorldArtifact } from './components/GenieWorldArtifact';
import { StrategistArtifact } from './components/StrategistArtifact';
import type {
  CompanionArtifactTab,
  FighterId,
  MatchStats,
  SavedArtifact,
} from './types/game';

const STORAGE_ARTIFACTS_KEY = 'ink_kombat_saved_artifacts_v1';
const STORAGE_MATCHES_KEY = 'ink_kombat_match_history_v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [p1Fighter, setP1Fighter] = useState<FighterId>('ignis');
  const [p2Fighter, setP2Fighter] = useState<FighterId>('frostveil');

  // Resizable Multi-Artifact Dynamic Workplace state
  const [fullscreenFight, setFullscreenFight] = useState(false);
  const [splitPercent, setSplitPercent] = useState(64);
  const [activeTab, setActiveTab] = useState<CompanionArtifactTab>('forge');
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  // Cross-artifact live wiring state
  const [customStageUrl, setCustomStageUrl] = useState<string | null>(null);
  const [customStageName, setCustomStageName] = useState<string | null>(null);
  const [worldSeedImage, setWorldSeedImage] = useState<string | null>(null);
  const [worldSeedPrompt, setWorldSeedPrompt] = useState<string | null>(null);
  const [genieActive, setGenieActive] = useState(false);

  const [latestMatchSummary, setLatestMatchSummary] = useState('');
  const [roundPulseBanner, setRoundPulseBanner] = useState<string | null>(null);

  const [savedArtifacts, setSavedArtifacts] = useState<SavedArtifact[]>(() =>
    loadFromStorage<SavedArtifact[]>(STORAGE_ARTIFACTS_KEY, []),
  );
  const [matchHistory, setMatchHistory] = useState<MatchStats[]>(() =>
    loadFromStorage<MatchStats[]>(STORAGE_MATCHES_KEY, []),
  );

  const workspaceRef = useRef<HTMLDivElement | null>(null);

  // Persist artifacts & match history locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ARTIFACTS_KEY, JSON.stringify(savedArtifacts.slice(0, 12)));
    } catch {
      // Ignore quota errors for large base64 images
    }
  }, [savedArtifacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MATCHES_KEY, JSON.stringify(matchHistory.slice(0, 20)));
    } catch {
      // Ignore storage errors
    }
  }, [matchHistory]);

  // Drag-to-resize split handle
  useEffect(() => {
    if (!isDraggingSplit) return;

    const onMove = (e: PointerEvent) => {
      const el = workspaceRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(42, Math.min(76, pct)));
    };

    const onUp = () => setIsDraggingSplit(false);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isDraggingSplit]);

  const handleEquipStage = useCallback((imageUrl: string, title: string) => {
    setCustomStageUrl(imageUrl);
    setCustomStageName(title);
  }, []);

  const handleSendToWorld = useCallback((imageUrl: string, prompt: string) => {
    setWorldSeedImage(imageUrl);
    setWorldSeedPrompt(prompt);
    setFullscreenFight(false);
    setActiveTab('world');
  }, []);

  const handleSaveArtifact = useCallback((artifact: SavedArtifact) => {
    setSavedArtifacts((prev) => [artifact, ...prev].slice(0, 12));
  }, []);

  const handleDeleteArtifact = useCallback((id: string) => {
    setSavedArtifacts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Automatically trigger ultra-fast Gemini 3.5 Flash Lite announcer callout after each round
  const handleRoundFinished = useCallback(
    (summary: { p1Name: string; p2Name: string; winnerName: string; roundStats: string }) => {
      setLatestMatchSummary(summary.roundStats);
      void (async () => {
        try {
          const res = await fetch('/api/gemini/commentary', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'pulse',
              ...summary,
            }),
          });
          if (!res.ok) return;
          const data = (await res.json()) as { text?: string };
          if (data.text) {
            setRoundPulseBanner(data.text);
          }
        } catch {
          // Non-blocking commentary pulse
        }
      })();
    },
    [],
  );

  const handleMatchFinished = useCallback((stats: MatchStats) => {
    setMatchHistory((prev) => [stats, ...prev].slice(0, 20));
    setLatestMatchSummary(
      `${stats.winnerName} defeated ${stats.winnerSide === 'p1' ? stats.p2Name : stats.p1Name} (${stats.p1Rounds}-${stats.p2Rounds}). Max combos: P1 ${stats.p1MaxCombo}, P2 ${stats.p2MaxCombo}. Finisher: ${stats.finisherUsed ? 'Yes' : 'No'}.`,
    );
  }, []);

  const openCompanionTab = (tab: CompanionArtifactTab) => {
    setFullscreenFight(false);
    setActiveTab(tab);
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0D0F14] text-[#F4F1EA]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="flex items-center justify-between gap-8 px-6 h-14 bg-[#151923] border-b-2 border-[#07080B] shrink-0">
        {/* Zone 1: Single-line Wordmark */}
        <a
          href="#arena"
          onClick={(e) => {
            e.preventDefault();
            setFullscreenFight(false);
          }}
          className="font-display text-3xl leading-none tracking-wider text-[#F4F1EA] whitespace-nowrap shrink-0"
        >
          INK KOMBAT
        </a>

        {/* Zone 2: 4 Clean Single-Line Navigation Links */}
        <nav
          aria-label="Workspace Artifacts"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#9BA3B8]"
        >
          <button
            type="button"
            onClick={() => setFullscreenFight(true)}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              fullscreenFight
                ? 'border-[#E11D48] text-[#F4F1EA]'
                : 'border-transparent hover:text-[#F4F1EA]'
            }`}
          >
            Arena
          </button>
          <button
            type="button"
            onClick={() => openCompanionTab('forge')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              !fullscreenFight && activeTab === 'forge'
                ? 'border-[#E11D48] text-[#F4F1EA]'
                : 'border-transparent hover:text-[#F4F1EA]'
            }`}
          >
            Art Forge
          </button>
          <button
            type="button"
            onClick={() => openCompanionTab('world')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              !fullscreenFight && activeTab === 'world'
                ? 'border-[#E11D48] text-[#F4F1EA]'
                : 'border-transparent hover:text-[#F4F1EA]'
            }`}
          >
            Playable World
          </button>
          <button
            type="button"
            onClick={() => openCompanionTab('strategist')}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              !fullscreenFight && activeTab === 'strategist'
                ? 'border-[#E11D48] text-[#F4F1EA]'
                : 'border-transparent hover:text-[#F4F1EA]'
            }`}
          >
            Strategist
          </button>
        </nav>

        {/* Zone 3: 1 Primary CTA Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setFullscreenFight((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E11D48] text-white hover:bg-[#BE123C] transition-colors whitespace-nowrap shrink-0"
          >
            {fullscreenFight ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Show Studio
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Fullscreen Fight
              </>
            )}
          </button>
        </div>
      </header>

      {/* Resizable Multi-Artifact Dynamic Workplace */}
      <main
        ref={workspaceRef}
        className="flex flex-col lg:flex-row flex-1 min-h-0 w-full overflow-hidden"
      >
        {/* Primary Pane: Live 2P Fight Arena */}
        <div
          className="flex flex-col min-h-0 min-w-0 flex-1 lg:flex-none"
          style={{
            width: fullscreenFight ? '100%' : undefined,
            flexBasis: fullscreenFight ? '100%' : `${splitPercent}%`,
          }}
        >
          <FightArena
            p1Fighter={p1Fighter}
            p2Fighter={p2Fighter}
            onSelectP1={setP1Fighter}
            onSelectP2={setP2Fighter}
            customStageUrl={customStageUrl}
            customStageName={customStageName}
            keyboardLockedByExternal={genieActive}
            roundPulseBanner={roundPulseBanner}
            onRoundFinished={handleRoundFinished}
            onMatchFinished={handleMatchFinished}
          />
        </div>

        {/* Draggable Split Divider + Companion Artifact Dock */}
        {!fullscreenFight && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize fight arena and studio artifact panes"
              onPointerDown={() => setIsDraggingSplit(true)}
              className={`hidden lg:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center border-x border-[#2B3245] transition-colors ${
                isDraggingSplit ? 'bg-[#E11D48]/35' : 'bg-[#11141C] hover:bg-[#1D2230]'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5 text-[#64748B]" />
            </div>

            <aside
              className="flex flex-col min-h-0 min-w-0 bg-[#151923] border-t lg:border-t-0 border-[#2B3245] flex-1"
              style={{
                flexBasis: `${100 - splitPercent}%`,
              }}
            >
              {/* Companion Artifact Switcher & Layout Quick Controls */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#11141C] border-b border-[#2B3245] shrink-0 overflow-x-auto">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['forge', 'Art Forge'],
                      ['world', 'World'],
                      ['strategist', 'Strategist'],
                      ['shelf', `Shelf (${savedArtifacts.length})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === id
                          ? 'bg-[#1D2230] text-[#F4F1EA] border border-[#2B3245]'
                          : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="hidden xl:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSplitPercent(64)}
                    className={`px-2 py-1 text-[11px] font-mono transition-colors ${
                      splitPercent >= 58 ? 'text-[#F4F1EA]' : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                    }`}
                  >
                    65/35
                  </button>
                  <span className="text-[#4B556B]">/</span>
                  <button
                    type="button"
                    onClick={() => setSplitPercent(50)}
                    className={`px-2 py-1 text-[11px] font-mono transition-colors ${
                      splitPercent < 58 ? 'text-[#F4F1EA]' : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                    }`}
                  >
                    50/50
                  </button>
                </div>
              </div>

              {/* Active Companion Artifact Body */}
              <div className="flex-1 min-h-0 overflow-hidden">
                {activeTab === 'forge' && (
                  <ArtForgeArtifact
                    onEquipStage={handleEquipStage}
                    onSendToWorld={handleSendToWorld}
                    onSaveArtifact={handleSaveArtifact}
                  />
                )}
                {activeTab === 'world' && (
                  <GenieWorldArtifact
                    seedImageUrl={worldSeedImage}
                    seedPrompt={worldSeedPrompt}
                    onClearSeed={() => {
                      setWorldSeedImage(null);
                      setWorldSeedPrompt(null);
                    }}
                    onActiveChange={setGenieActive}
                  />
                )}
                {activeTab === 'strategist' && (
                  <StrategistArtifact
                    p1Fighter={p1Fighter}
                    p2Fighter={p2Fighter}
                    latestMatchSummary={latestMatchSummary}
                    latestPulseText={roundPulseBanner}
                    onPulseGenerated={setRoundPulseBanner}
                    onSaveArtifact={handleSaveArtifact}
                  />
                )}
                {activeTab === 'shelf' && (
                  <ArtifactShelf
                    artifacts={savedArtifacts}
                    matchHistory={matchHistory}
                    onEquipStage={handleEquipStage}
                    onSendToWorld={handleSendToWorld}
                    onDeleteArtifact={handleDeleteArtifact}
                  />
                )}
              </div>
            </aside>
          </>
        )}
      </main>
    </div>
  );
}
