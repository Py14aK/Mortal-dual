import { FIGHTERS } from '../data/fighters';
import type { FighterHudState, HudSnapshot } from '../types/game';

interface DynamicHudProps {
  hud: HudSnapshot;
}

function EnergyMeter({
  energy,
  maxEnergy,
  align,
}: {
  energy: number;
  maxEnergy: number;
  align: 'left' | 'right';
}) {
  const bars = Math.floor(energy / 100);
  const seg1 = Math.min(100, energy);
  const seg2 = Math.min(100, Math.max(0, energy - 100));
  const seg3 = Math.min(100, Math.max(0, energy - 200));
  const segments = align === 'left' ? [seg1, seg2, seg3] : [seg3, seg2, seg1];

  const statusText =
    bars >= 3 ? 'SUPER READY' : bars >= 2 ? 'BREAKER READY' : bars >= 1 ? 'EX READY' : 'CHARGING';

  return (
    <div className={`mt-1.5 flex flex-col ${align === 'right' ? 'items-end' : 'items-start'}`}>
      <div className="flex w-full items-center gap-1">
        {segments.map((fill, idx) => (
          <div
            key={idx}
            className="relative h-2.5 flex-1 overflow-hidden bg-[#0A0C12] border border-[#07080B]"
          >
            <div
              className="h-full transition-transform duration-75 origin-left"
              style={{
                width: `${fill}%`,
                marginLeft: align === 'right' ? 'auto' : undefined,
                backgroundColor:
                  bars >= 3 ? '#F59E0B' : fill >= 100 ? '#38BDF8' : '#D97706',
              }}
            />
          </div>
        ))}
      </div>
      <div
        className={`mt-0.5 flex items-center gap-2 text-[11px] font-mono tabular-nums ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span className={bars >= 3 ? 'text-[#F59E0B] font-bold' : 'text-[#9BA3B8]'}>
          {statusText}
        </span>
        <span aria-hidden="true" className="text-[#4B556B]">
          ·
        </span>
        <span className="text-[#CBD5E1]">
          {Math.round((energy / maxEnergy) * 100)}% ({bars}/3)
        </span>
      </div>
    </div>
  );
}

function PlayerHudBar({
  player,
  side,
}: {
  player: FighterHudState;
  side: 'p1' | 'p2';
}) {
  const profile = FIGHTERS[player.fighterId];
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (player.displayHp / player.maxHp) * 100));
  const isRight = side === 'p2';
  const lowHp = hpPct <= 25;

  return (
    <div className="flex-1 min-w-0">
      {/* Name, HP count, and Round Pips */}
      <div
        className={`mb-1 flex items-baseline justify-between gap-2 ${
          isRight ? 'flex-row-reverse' : ''
        }`}
      >
        <div className={`flex items-baseline gap-2 min-w-0 ${isRight ? 'flex-row-reverse' : ''}`}>
          <span
            className="font-display text-2xl leading-none tracking-wide text-[#F4F1EA] truncate"
            style={{ textShadow: '2px 2px 0 #07080B' }}
          >
            {player.name}
          </span>
          <span className="text-xs font-mono text-[#9BA3B8] whitespace-nowrap shrink-0">
            {side === 'p1' ? 'P1' : 'P2'}
          </span>
        </div>

        <div className={`flex items-center gap-2 shrink-0 ${isRight ? 'flex-row-reverse' : ''}`}>
          <span className="font-mono text-xs tabular-nums text-[#F4F1EA]">
            HP {player.hp}/{player.maxHp}
          </span>
          <div className="flex items-center gap-1" aria-label={`Rounds won: ${player.roundsWon} of 2`}>
            {[0, 1].map((pip) => (
              <span
                key={pip}
                className="inline-block w-3 h-3 border-2 border-[#07080B]"
                style={{
                  backgroundColor:
                    player.roundsWon > pip ? '#F59E0B' : 'rgba(20, 24, 34, 0.85)',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Health Bar with delayed crimson damage trail */}
      <div className="relative h-5 w-full overflow-hidden bg-[#090B10] border-2 border-[#07080B] shadow-[3px_3px_0_#07080B]">
        {/* Damage catch-up trail */}
        <div
          className="absolute inset-y-0 bg-[#E11D48] transition-all duration-100"
          style={{
            width: `${trailPct}%`,
            right: isRight ? 0 : undefined,
            left: isRight ? undefined : 0,
          }}
        />
        {/* Active Health Fill */}
        <div
          className="absolute inset-y-0 transition-all duration-75"
          style={{
            width: `${hpPct}%`,
            right: isRight ? 0 : undefined,
            left: isRight ? undefined : 0,
            backgroundColor: lowHp ? '#F97316' : profile.primaryColor,
          }}
        />
        {/* Crisp Cel Highlight Stripe */}
        <div className="absolute inset-x-0 top-0 h-1.5 bg-white/20 pointer-events-none" />
      </div>

      {/* 3-Segment Energy Meter */}
      <EnergyMeter
        energy={player.energy}
        maxEnergy={player.maxEnergy}
        align={isRight ? 'right' : 'left'}
      />

      {/* Live Combo Counter & Rolling Input Sequence Buffer */}
      <div
        className={`mt-1.5 flex items-center justify-between gap-2 min-h-[22px] ${
          isRight ? 'flex-row-reverse' : ''
        }`}
      >
        <div className="flex items-center gap-1 font-mono text-[11px] text-[#CBD5E1]">
          {player.recentInputs.map((g) => (
            <span
              key={g.id}
              className="px-1 py-0.5 bg-[#0D0F14]/90 border border-[#2B3245] leading-none"
            >
              {g.symbol}
            </span>
          ))}
        </div>

        {player.comboCount >= 2 && (
          <div
            className="font-display text-xl leading-none tracking-wide text-[#F59E0B] whitespace-nowrap"
            style={{ textShadow: '2px 2px 0 #07080B' }}
          >
            {player.comboCount} HITS · {player.comboDamage} DMG
          </div>
        )}
      </div>
    </div>
  );
}

export function DynamicHud({ hud }: DynamicHudProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-4 pt-3">
      <div className="flex items-start gap-4">
        <PlayerHudBar player={hud.p1} side="p1" />

        {/* Central Round & Timer Block */}
        <div className="flex flex-col items-center shrink-0 pt-0.5">
          <div className="flex h-12 w-14 items-center justify-center bg-[#0D0F14] border-2 border-[#07080B] shadow-[3px_3px_0_#07080B]">
            <span
              className={`font-display text-4xl leading-none tabular-nums ${
                hud.timerSeconds <= 15 ? 'text-[#E11D48]' : 'text-[#F4F1EA]'
              }`}
            >
              {String(hud.timerSeconds).padStart(2, '0')}
            </span>
          </div>
          <span className="mt-1 font-mono text-[11px] text-[#CBD5E1] tracking-wider whitespace-nowrap">
            RND {hud.roundNumber}
          </span>
        </div>

        <PlayerHudBar player={hud.p2} side="p2" />
      </div>
    </div>
  );
}
