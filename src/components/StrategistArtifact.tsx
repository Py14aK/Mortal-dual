import { useState } from 'react';
import { BookmarkPlus, Brain, Loader2, RotateCcw, Sparkles, Zap } from 'lucide-react';
import { FIGHTERS } from '../data/fighters';
import type { FighterId, SavedArtifact } from '../types/game';

interface StrategistArtifactProps {
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  latestMatchSummary: string;
  latestPulseText: string | null;
  onPulseGenerated: (text: string) => void;
  onSaveArtifact: (artifact: SavedArtifact) => void;
}

type StrategistMode = 'deep' | 'architect' | 'lore';
type CarbonThinkingLevel = 'low' | 'medium' | 'high';

const DEFAULT_THINKING_BY_MODE: Record<StrategistMode, CarbonThinkingLevel> = {
  deep: 'high',
  architect: 'medium',
  lore: 'low',
};

export function StrategistArtifact({
  p1Fighter,
  p2Fighter,
  latestMatchSummary,
  latestPulseText,
  onPulseGenerated,
  onSaveArtifact,
}: StrategistArtifactProps) {
  const p1 = FIGHTERS[p1Fighter];
  const p2 = FIGHTERS[p2Fighter];

  const [mode, setMode] = useState<StrategistMode>('deep');
  const [thinkingLevel, setThinkingLevel] = useState<CarbonThinkingLevel>('high');
  const [query, setQuery] = useState(
    `Break down the optimal neutral spacing, EX meter usage, and anti-projectile counterplay for ${p1.name} vs ${p2.name}.`,
  );
  const [loading, setLoading] = useState(false);
  const [pulseLoading, setPulseLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeInteractionId, setActiveInteractionId] = useState<string | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [output, setOutput] = useState<{
    text: string;
    thoughtSummary?: string;
    model: string;
    thinkingLevel: CarbonThinkingLevel;
    title: string;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const resetThread = () => {
    setActiveInteractionId(null);
    setTurnCount(0);
    setSavedNotice(false);
  };

  const handleSelectMode = (nextMode: StrategistMode) => {
    setMode(nextMode);
    setThinkingLevel(DEFAULT_THINKING_BY_MODE[nextMode]);
    resetThread();
    if (nextMode === 'deep') {
      setQuery(
        `Analyze optimal spacing, EX meter burns, and combo-breaker timing for ${p1.name} fighting ${p2.name}.`,
      );
    } else if (nextMode === 'architect') {
      setQuery(
        `Design an advanced 5-hit combo chain and cinematic Finisher storyboard for ${p1.name} against ${p2.name}.`,
      );
    } else {
      setQuery(
        `Write a crisp pre-match comic rival dialogue between ${p1.name} and ${p2.name} before Round 1.`,
      );
    }
  };

  const handleRunAnalysis = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setError(null);
    setSavedNotice(false);

    try {
      if (mode === 'deep') {
        const res = await fetch('/api/gemini/strategist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: query.trim(),
            p1Name: p1.name,
            p2Name: p2.name,
            matchSummary: latestMatchSummary,
            thinkingLevel,
            previousInteractionId: activeInteractionId ?? undefined,
          }),
        });
        const data = (await res.json()) as {
          analysis?: string;
          thoughtSummary?: string;
          interactionId?: string;
          model?: string;
          thinkingLevel?: CarbonThinkingLevel;
          error?: string;
        };
        if (!res.ok || !data.analysis) {
          throw new Error(data.error || 'Strategy request failed.');
        }
        if (data.interactionId) {
          setActiveInteractionId(data.interactionId);
          setTurnCount((prev) => prev + 1);
        }
        setOutput({
          text: data.analysis,
          thoughtSummary: data.thoughtSummary,
          model: data.model ?? 'gemini-4-carbon',
          thinkingLevel: data.thinkingLevel ?? thinkingLevel,
          title: `Deep Matchup: ${p1.name} vs ${p2.name}`,
        });
      } else {
        const res = await fetch('/api/gemini/commentary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: mode === 'architect' ? 'architect' : 'quick_lore',
            prompt: query.trim(),
            p1Name: p1.name,
            p2Name: p2.name,
            thinkingLevel,
            previousInteractionId: activeInteractionId ?? undefined,
          }),
        });
        const data = (await res.json()) as {
          text?: string;
          thoughtSummary?: string;
          interactionId?: string;
          model?: string;
          thinkingLevel?: CarbonThinkingLevel;
          error?: string;
        };
        if (!res.ok || !data.text) {
          throw new Error(data.error || 'Generation request failed.');
        }
        if (data.interactionId) {
          setActiveInteractionId(data.interactionId);
          setTurnCount((prev) => prev + 1);
        }
        setOutput({
          text: data.text,
          thoughtSummary: data.thoughtSummary,
          model: data.model ?? 'gemini-4-carbon',
          thinkingLevel: data.thinkingLevel ?? thinkingLevel,
          title:
            mode === 'architect'
              ? `Combo Blueprint: ${p1.name}`
              : `Rival Clash: ${p1.name} vs ${p2.name}`,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach strategist.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPulse = async () => {
    if (pulseLoading) return;
    setPulseLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/gemini/commentary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'pulse',
          p1Name: p1.name,
          p2Name: p2.name,
          winnerName: p1.name,
          roundStats: latestMatchSummary || `Live matchup between ${p1.name} and ${p2.name}`,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error || 'Announcer pulse failed.');
      }
      onPulseGenerated(data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate announcer pulse.');
    } finally {
      setPulseLoading(false);
    }
  };

  const handleSaveOutput = () => {
    if (!output) return;
    onSaveArtifact({
      id: `doc_${Date.now()}`,
      kind: mode === 'lore' ? 'lore' : 'strategy',
      title: output.title,
      subtitle: `${p1.name} vs ${p2.name} · ${output.thinkingLevel} thinking`,
      createdAt: Date.now(),
      textContent: output.text,
      modelUsed: output.model,
    });
    setSavedNotice(true);
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-4 space-y-4">
      <div>
        <h2 className="font-display text-3xl leading-none tracking-wide text-[#F4F1EA]">
          GRANDMASTER STRATEGIST
        </h2>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Active matchup: <span className="text-[#F4F1EA]">{p1.name}</span> vs{' '}
          <span className="text-[#F4F1EA]">{p2.name}</span> · Gemini 4 Carbon tactical reasoning,
          combo routes, and rival lore.
        </p>
      </div>

      {/* Fast Match Commentary Pulse */}
      <div className="p-3 bg-[#0D0F14] border border-[#2B3245] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#F4F1EA]">Fast Announcer Callout</span>
          <button
            type="button"
            disabled={pulseLoading}
            onClick={handleQuickPulse}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#1D2230] text-[#F59E0B] hover:bg-[#2B3245] disabled:opacity-50 whitespace-nowrap"
          >
            {pulseLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            Refresh Callout
          </button>
        </div>
        <p className="text-xs text-[#CBD5E1] leading-relaxed">
          {latestPulseText ||
            'Finish a round in the arena or click Refresh Callout for instant announcer commentary and a tactical tip.'}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 bg-[#0D0F14] p-0.5 border border-[#2B3245]">
        <button
          type="button"
          onClick={() => handleSelectMode('deep')}
          className={`py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            mode === 'deep' ? 'bg-[#E11D48] text-white' : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
          }`}
        >
          High Thinking
        </button>
        <button
          type="button"
          onClick={() => handleSelectMode('architect')}
          className={`py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            mode === 'architect' ? 'bg-[#E11D48] text-white' : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
          }`}
        >
          Combo Architect
        </button>
        <button
          type="button"
          onClick={() => handleSelectMode('lore')}
          className={`py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            mode === 'lore' ? 'bg-[#E11D48] text-white' : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
          }`}
        >
          Rival Lore
        </button>
      </div>

      {/* Tunable Gemini 4 Carbon Thinking Level & Multi-Turn Thread Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#9BA3B8] whitespace-nowrap">Thinking Effort</span>
          <div className="flex items-center bg-[#0D0F14] p-0.5 border border-[#2B3245]">
            {(['low', 'medium', 'high'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setThinkingLevel(lvl)}
                className={`px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  thinkingLevel === lvl
                    ? 'bg-[#1D2230] text-[#F4F1EA]'
                    : 'text-[#9BA3B8] hover:text-[#F4F1EA]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {activeInteractionId && (
          <div className="flex items-center gap-2 text-xs text-[#9BA3B8]">
            <span className="font-mono tabular-nums">Turn {turnCount}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={resetThread}
              className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-[#F4F1EA] whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              New Thread
            </button>
          </div>
        )}
      </div>

      {/* Query Input */}
      <div>
        <label htmlFor="strat-query" className="block text-xs font-medium text-[#9BA3B8] mb-1.5">
          {activeInteractionId
            ? 'Follow-Up Question (Continues Active Thread)'
            : mode === 'deep'
              ? 'Complex Tactical Question (Deep Reasoning)'
              : mode === 'architect'
                ? 'Combo Route or Finisher Request'
                : 'Rival Dialogue or Lore Prompt'}
        </label>
        <textarea
          id="strat-query"
          rows={3}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full p-3 text-xs bg-[#0D0F14] text-[#F4F1EA] border border-[#2B3245] focus:outline-none focus:border-[#E11D48] resize-none"
        />
      </div>

      <button
        type="button"
        disabled={loading || !query.trim()}
        onClick={handleRunAnalysis}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#E11D48] text-white text-sm font-semibold hover:bg-[#BE123C] disabled:opacity-50 transition-colors"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Thinking ({thinkingLevel})...
          </>
        ) : (
          <>
            {mode === 'deep' ? <Brain className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            {activeInteractionId
              ? 'Send Follow-Up'
              : mode === 'deep'
                ? 'Run High-Thinking Analysis'
                : mode === 'architect'
                  ? 'Build Combo Blueprint'
                  : 'Generate Rival Intro'}
          </>
        )}
      </button>

      {error && (
        <div className="p-3 bg-[#2A1219] border border-[#E11D48]/60 text-xs text-[#FDA4AF]">
          {error}
        </div>
      )}

      {/* Structured Output Panel */}
      {output && (
        <div className="space-y-3 pt-2 border-t border-[#2B3245]">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-[#9BA3B8] min-w-0 truncate">
              <span className="font-semibold text-[#F4F1EA]">{output.title}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono">
                {output.model} ({output.thinkingLevel})
              </span>
            </div>
            <button
              type="button"
              onClick={handleSaveOutput}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F59E0B] hover:text-[#FDE047] whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              {savedNotice ? 'Saved to Shelf' : 'Save Dossier'}
            </button>
          </div>

          {output.thoughtSummary && (
            <details className="bg-[#0D0F14] border border-[#2B3245] p-3 text-xs text-[#9BA3B8]">
              <summary className="cursor-pointer font-semibold text-[#CBD5E1]">
                View Reasoning Summary
              </summary>
              <p className="mt-2 whitespace-pre-wrap leading-relaxed">{output.thoughtSummary}</p>
            </details>
          )}

          <div className="p-3.5 bg-[#0D0F14] border border-[#2B3245] text-xs sm:text-sm text-[#F4F1EA] whitespace-pre-wrap leading-relaxed">
            {output.text}
          </div>
        </div>
      )}
    </div>
  );
}

