import { useState } from 'react';
import { X } from 'lucide-react';
import { FIGHTER_LIST } from '../data/fighters';
import type { FighterId } from '../types/game';

interface MoveListModalProps {
  open: boolean;
  initialFighterId: FighterId;
  onClose: () => void;
}

export function MoveListModal({ open, initialFighterId, onClose }: MoveListModalProps) {
  const [selectedId, setSelectedId] = useState<FighterId>(initialFighterId);

  if (!open) return null;

  const fighter = FIGHTER_LIST.find((f) => f.id === selectedId) ?? FIGHTER_LIST[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Fighter Move List and Controls"
    >
      <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#151923] border-2 border-[#07080B] shadow-[6px_6px_0_#07080B]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2B3245]">
          <div>
            <h2 className="font-display text-3xl tracking-wide text-[#F4F1EA]">
              Fighter Move List &amp; Controls
            </h2>
            <p className="text-xs text-[#9BA3B8]">
              Dedicated special keys, directional combo sequences, and iconic finishing moves
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center bg-[#1D2230] text-[#F4F1EA] hover:bg-[#2B3245] transition-colors"
            aria-label="Close move list"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Shared Keyboard Reference */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#0D0F14] border border-[#2B3245]">
              <h3 className="text-sm font-semibold text-[#F4F1EA] mb-2">
                Player 1 Controls (Left)
              </h3>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs font-mono text-[#CBD5E1]">
                <span>Move / Jump / Crouch</span>
                <span className="text-[#F4F1EA]">A D / W / S</span>
                <span>Light / Heavy Attack</span>
                <span className="text-[#F4F1EA]">F / G</span>
                <span>Block / Breaker (2 Bars)</span>
                <span className="text-[#F4F1EA]">H</span>
                <span>Projectile Attack</span>
                <span className="text-[#F59E0B]">R</span>
                <span>Special Move</span>
                <span className="text-[#F59E0B]">T</span>
                <span>Super (3 Bars) / Finisher</span>
                <span className="text-[#E11D48]">Y</span>
              </div>
            </div>

            <div className="p-4 bg-[#0D0F14] border border-[#2B3245]">
              <h3 className="text-sm font-semibold text-[#F4F1EA] mb-2">
                Player 2 Controls (Right)
              </h3>
              <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs font-mono text-[#CBD5E1]">
                <span>Move / Jump / Crouch</span>
                <span className="text-[#F4F1EA]">← → / ↑ / ↓</span>
                <span>Light / Heavy Attack</span>
                <span className="text-[#F4F1EA]">J / K (or 1 / 2)</span>
                <span>Block / Breaker (2 Bars)</span>
                <span className="text-[#F4F1EA]">L (or 3)</span>
                <span>Projectile Attack</span>
                <span className="text-[#38BDF8]">U (or 4)</span>
                <span>Special Move</span>
                <span className="text-[#38BDF8]">I (or 5)</span>
                <span>Super (3 Bars) / Finisher</span>
                <span className="text-[#E11D48]">O (or 6)</span>
              </div>
            </div>
          </div>

          {/* Fighter Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#2B3245] pb-3">
            {FIGHTER_LIST.map((f) => {
              const active = f.id === fighter.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedId(f.id)}
                  className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-[#0D0F14] text-[#9BA3B8] hover:text-[#F4F1EA] border border-[#2B3245]'
                  }`}
                >
                  {f.name}
                </button>
              );
            })}
          </div>

          {/* Moves Table */}
          <div className="space-y-2.5">
            {fighter.moves.map((move) => (
              <div
                key={move.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 bg-[#0D0F14] border border-[#2B3245]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
                    <span>{move.name}</span>
                    <span aria-hidden="true" className="text-[#4B556B]">
                      ·
                    </span>
                    <span className="text-xs font-mono text-[#F59E0B] tabular-nums">
                      {move.type === 'finisher' ? 'FATALITY' : `${move.damage} DMG`}
                    </span>
                    {move.meterCost > 0 && (
                      <>
                        <span aria-hidden="true" className="text-[#4B556B]">
                          ·
                        </span>
                        <span className="text-xs font-mono text-[#38BDF8]">
                          {move.meterCost / 100} Bar{move.meterCost > 100 ? 's' : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#9BA3B8]">{move.description}</p>
                </div>

                <div className="shrink-0 text-right font-mono text-xs text-[#CBD5E1] space-y-0.5">
                  <div>
                    <span className="text-[#9BA3B8]">P1: </span>
                    <span className="text-[#F4F1EA]">{move.p1Keys}</span>
                  </div>
                  <div>
                    <span className="text-[#9BA3B8]">P2: </span>
                    <span className="text-[#F4F1EA]">{move.p2Keys}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
