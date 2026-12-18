import { Globe, Swords, Trash2 } from 'lucide-react';
import type { MatchStats, SavedArtifact } from '../types/game';

interface ArtifactShelfProps {
  artifacts: SavedArtifact[];
  matchHistory: MatchStats[];
  onEquipStage: (imageUrl: string, title: string) => void;
  onSendToWorld: (imageUrl: string, prompt: string) => void;
  onDeleteArtifact: (id: string) => void;
}

export function ArtifactShelf({
  artifacts,
  matchHistory,
  onEquipStage,
  onSendToWorld,
  onDeleteArtifact,
}: ArtifactShelfProps) {
  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-4 space-y-6">
      <div>
        <h2 className="font-display text-3xl leading-none tracking-wide text-[#F4F1EA]">
          ARTIFACT SHELF &amp; RECORDS
        </h2>
        <p className="mt-1 text-xs text-[#9BA3B8]">
          Saved stages, comic illustrations, tactical dossiers, and local 2P match records.
        </p>
      </div>

      {/* Saved Studio Artifacts */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[#2B3245] pb-1.5">
          <h3 className="text-xs font-semibold text-[#F4F1EA]">Saved Artifacts</h3>
          <span className="text-xs font-mono tabular-nums text-[#9BA3B8]">
            {artifacts.length} items
          </span>
        </div>

        {artifacts.length === 0 ? (
          <p className="text-xs text-[#9BA3B8] py-4 text-center bg-[#0D0F14] border border-[#2B3245]">
            Generate art in Art Forge or save a tactical breakdown from Strategist to collect
            artifacts here.
          </p>
        ) : (
          <div className="space-y-3">
            {artifacts.map((art) => (
              <div
                key={art.id}
                className="p-3 bg-[#0D0F14] border border-[#2B3245] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F4F1EA] truncate">{art.title}</div>
                    <div className="text-[11px] text-[#9BA3B8] font-mono">
                      {art.subtitle} · {new Date(art.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteArtifact(art.id)}
                    className="p-1 text-[#9BA3B8] hover:text-[#E11D48] shrink-0"
                    aria-label="Delete artifact"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {art.imageUrl && (
                  <>
                    <div className="w-full max-h-40 overflow-hidden bg-[#090B10] border border-[#07080B] flex justify-center">
                      <img
                        src={art.imageUrl}
                        alt={art.title}
                        referrerPolicy="no-referrer"
                        className="max-h-40 w-auto object-contain"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEquipStage(art.imageUrl!, art.title)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-semibold bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245]"
                      >
                        <Swords className="w-3 h-3 text-[#F59E0B]" />
                        Equip Stage
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendToWorld(art.imageUrl!, art.title)}
                        className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-semibold bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245]"
                      >
                        <Globe className="w-3 h-3 text-[#38BDF8]" />
                        Seed World
                      </button>
                    </div>
                  </>
                )}

                {art.textContent && (
                  <p className="text-xs text-[#CBD5E1] whitespace-pre-wrap line-clamp-5 leading-relaxed">
                    {art.textContent}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Match History */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between border-b border-[#2B3245] pb-1.5">
          <h3 className="text-xs font-semibold text-[#F4F1EA]">Recent Matches</h3>
          <span className="text-xs font-mono tabular-nums text-[#9BA3B8]">
            {matchHistory.length} played
          </span>
        </div>

        {matchHistory.length === 0 ? (
          <p className="text-xs text-[#9BA3B8] py-4 text-center bg-[#0D0F14] border border-[#2B3245]">
            Complete a 2-player or CPU match to record win streaks, max combos, and fatalities.
          </p>
        ) : (
          <div className="space-y-2">
            {matchHistory.slice(0, 8).map((m, idx) => (
              <div
                key={`${m.timestamp}_${idx}`}
                className="p-2.5 bg-[#0D0F14] border border-[#2B3245] text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#F4F1EA] truncate">
                    {m.winnerName} def. {m.winnerSide === 'p1' ? m.p2Name : m.p1Name}
                  </div>
                  <div className="text-[11px] font-mono text-[#9BA3B8] tabular-nums">
                    Score {m.p1Rounds}-{m.p2Rounds} · Max Combo {Math.max(m.p1MaxCombo, m.p2MaxCombo)}
                    {m.finisherUsed ? ' · FATALITY' : ''}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#9BA3B8] shrink-0">
                  {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
