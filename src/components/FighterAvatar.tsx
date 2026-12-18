import { useState } from 'react';
import { Flame, Mountain, Snowflake, Zap } from 'lucide-react';
import type { FighterProfile } from '../types/game';

interface FighterAvatarProps {
  fighter: FighterProfile;
  className?: string;
}

export function FighterAvatar({ fighter, className = 'w-14 h-14' }: FighterAvatarProps) {
  const [failed, setFailed] = useState(false);

  const ElementIcon =
    fighter.element === 'flame'
      ? Flame
      : fighter.element === 'cryo'
        ? Snowflake
        : fighter.element === 'storm'
          ? Zap
          : Mountain;

  if (failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-[#151923] border-2 border-[#07080B] ${className}`}
        style={{
          backgroundImage: `linear-gradient(135deg, ${fighter.secondaryColor}44, #0D0F14 80%)`,
        }}
        aria-label={`${fighter.name} portrait`}
      >
        <ElementIcon className="w-6 h-6" style={{ color: fighter.primaryColor }} />
        <span className="mt-0.5 font-display text-xs tracking-wider text-[#F4F1EA]">
          {fighter.name}
        </span>
      </div>
    );
  }

  return (
    <img
      src={fighter.portraitUrl}
      alt={`${fighter.name} — ${fighter.title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover border-2 border-[#07080B] bg-[#151923] ${className}`}
    />
  );
}
