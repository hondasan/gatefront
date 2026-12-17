import { EQUIPMENT_MAP } from '../game/data/equipment';
import type { EquipmentCategory } from '../game/data/types';

export function CaptainAvatarIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="samuraiGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="samuraiRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
      </defs>
      {/* 朱の陣羽織 */}
      <path d="M7 30 L4 42 L18 41 L20 31 Z" fill="url(#samuraiRed)" stroke="#7f1d1d" strokeWidth="1" />
      <path d="M41 30 L44 42 L30 41 L28 31 Z" fill="url(#samuraiRed)" stroke="#7f1d1d" strokeWidth="1" />
      {/* 黒鉄大鎧＆金小札肩当て */}
      <rect x="10" y="29" width="28" height="14" rx="3" fill="#1e293b" stroke="#facc15" strokeWidth="1.2" />
      <path d="M8 29 L16 29 L14 37 L8 37 Z" fill="url(#samuraiGold)" />
      <path d="M40 29 L32 29 L34 37 L40 37 Z" fill="url(#samuraiGold)" />
      <rect x="19" y="31" width="10" height="8" rx="1.5" fill="#dc2626" stroke="#facc15" strokeWidth="1.2" />
      {/* 兜の吹返し・錣 */}
      <path d="M9 17 L13 15 L14 25 L8 24 Z" fill="#b91c1c" stroke="#facc15" strokeWidth="1" />
      <path d="M39 17 L35 15 L34 25 L40 24 Z" fill="#b91c1c" stroke="#facc15" strokeWidth="1" />
      {/* 黒鉄兜本体 */}
      <path d="M12 18 Q24 6 36 18 L35 27 Q24 30 13 27 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
      {/* 鋭い目の発光 */}
      <path d="M16 21 L22 22 L16 24 Z" fill="#38bdf8" />
      <path d="M32 21 L26 22 L32 24 Z" fill="#38bdf8" />
      {/* 巨大な金鍬形前立 */}
      <path d="M22 14 L11 3 L16 2 L24 11 L32 2 L37 3 L26 14 Z" fill="url(#samuraiGold)" stroke="#78350f" strokeWidth="0.9" />
      <circle cx="24" cy="13" r="2.6" fill="#fef08a" stroke="#b45309" strokeWidth="0.9" />
    </svg>
  );
}

export function EquipmentIcon({
  equipmentId,
  category,
  className = 'h-7 w-7',
}: {
  equipmentId: string;
  category?: EquipmentCategory;
  className?: string;
}) {
  const def = EQUIPMENT_MAP[equipmentId];
  const cat = category ?? def?.category ?? 'primary';
  const shape = def?.modelShape ?? 'rifle';
  const accent = def?.accentColor ?? '#38bdf8';
  const secondary = def?.secondaryColor ?? '#facc15';

  if (cat === 'primary') {
    if (shape === 'gatling') {
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="13" width="12" height="10" rx="2" fill="#334155" stroke={accent} strokeWidth="1.4" />
          <line x1="16" y1="14" x2="32" y2="14" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="18" x2="33" y2="18" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="22" x2="32" y2="22" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="8" y="23" width="5" height="7" rx="1" fill={accent} />
        </svg>
      );
    }
    if (shape === 'railgun' || shape === 'beam' || shape === 'sniper') {
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="3" y="14" width="14" height="8" rx="2" fill="#1e293b" stroke={accent} strokeWidth="1.3" />
          <line x1="15" y1="15" x2="34" y2="15" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="15" y1="20" x2="32" y2="20" stroke={secondary} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="29" cy="17.5" r="2.5" fill="#ffffff" />
          <rect x="7" y="22" width="4" height="7" rx="1" fill={secondary} />
        </svg>
      );
    }
    if (shape === 'cannon' || shape === 'missile' || shape === 'flamer') {
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="11" width="24" height="12" rx="3" fill="#1e293b" stroke={accent} strokeWidth="1.5" />
          <rect x="26" y="13" width="6" height="8" rx="1.5" fill={secondary} />
          <circle cx="15" cy="17" r="3.5" fill={accent} />
          <rect x="8" y="23" width="5" height="7" rx="1" fill={secondary} />
        </svg>
      );
    }
    if (shape === 'shotgun' || shape === 'wave' || shape === 'arcgun' || shape === 'pulse') {
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="4" y="14" width="16" height="8" rx="2" fill="#1e293b" stroke={accent} strokeWidth="1.4" />
          <path d="M22 18 L32 10 M22 18 L33 18 M22 18 L32 26" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="8" y="22" width="4" height="7" rx="1" fill={secondary} />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <rect x="4" y="13" width="19" height="8" rx="2" fill="#1e293b" stroke={accent} strokeWidth="1.4" />
        <rect x="22" y="15" width="10" height="4" rx="1" fill={accent} />
        <rect x="12" y="10" width="8" height="3" rx="1" fill={secondary} />
        <rect x="14" y="21" width="4" height="6" rx="1" fill={secondary} />
        <rect x="7" y="21" width="4" height="8" rx="1" fill="#475569" />
      </svg>
    );
  }

  if (cat === 'bullet') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path d="M18 4 L25 14 L25 30 L11 30 L11 14 Z" fill="#1e293b" stroke={accent} strokeWidth="1.8" />
        <path d="M18 7 L22 14 L22 25 L14 25 L14 14 Z" fill={accent} opacity="0.85" />
        <line x1="11" y1="27" x2="25" y2="27" stroke={secondary} strokeWidth="2.4" />
      </svg>
    );
  }

  if (cat === 'subweapon') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <polygon points="18,4 30,18 18,32 6,18" fill="#0f172a" stroke={accent} strokeWidth="1.8" />
        <circle cx="18" cy="18" r="5" fill={secondary} />
        <circle cx="18" cy="18" r="2.2" fill="#ffffff" />
      </svg>
    );
  }

  if (cat === 'armor') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path
          d="M7 8 L18 5 L29 8 L28 21 Q24 29 18 32 Q12 29 8 21 Z"
          fill="#1e293b"
          stroke={accent}
          strokeWidth="1.8"
        />
        <path d="M18 10 L23 14 L18 24 L13 14 Z" fill={secondary} opacity="0.9" />
      </svg>
    );
  }

  if (cat === 'summon') {
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path d="M18 6 L31 20 L25 22 L18 15 L11 22 L5 20 Z" fill={accent} />
        <rect x="13" y="15" width="10" height="12" rx="2" fill="#1e293b" stroke={secondary} strokeWidth="1.5" />
        <circle cx="18" cy="21" r="2.5" fill={accent} />
      </svg>
    );
  }

  // soldier
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <circle cx="18" cy="13" r="6.5" fill={accent} stroke="#e0f2fe" strokeWidth="1.2" />
      <rect x="13" y="11" width="10" height="3.5" rx="1.5" fill="#0f172a" />
      <path d="M9 30 Q9 21 18 21 Q27 21 27 30 Z" fill="#1e3a8a" stroke={secondary} strokeWidth="1.4" />
    </svg>
  );
}
