import { EQUIPMENT_MAP } from '../game/data/equipment';
import type { EquipmentCategory, SengokuWeaponId } from '../game/data/types';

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
      <path d="M7 30 L4 42 L18 41 L20 31 Z" fill="url(#samuraiRed)" stroke="#7f1d1d" strokeWidth="1" />
      <path d="M41 30 L44 42 L30 41 L28 31 Z" fill="url(#samuraiRed)" stroke="#7f1d1d" strokeWidth="1" />
      <rect x="10" y="29" width="28" height="14" rx="3" fill="#1e293b" stroke="#facc15" strokeWidth="1.2" />
      <path d="M8 29 L16 29 L14 37 L8 37 Z" fill="url(#samuraiGold)" />
      <path d="M40 29 L32 29 L34 37 L40 37 Z" fill="url(#samuraiGold)" />
      <rect x="19" y="31" width="10" height="8" rx="1.5" fill="#dc2626" stroke="#facc15" strokeWidth="1.2" />
      <path d="M9 17 L13 15 L14 25 L8 24 Z" fill="#b91c1c" stroke="#facc15" strokeWidth="1" />
      <path d="M39 17 L35 15 L34 25 L40 24 Z" fill="#b91c1c" stroke="#facc15" strokeWidth="1" />
      <path d="M12 18 Q24 6 36 18 L35 27 Q24 30 13 27 Z" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
      <path d="M16 21 L22 22 L16 24 Z" fill="#38bdf8" />
      <path d="M32 21 L26 22 L32 24 Z" fill="#38bdf8" />
      <path d="M22 14 L11 3 L16 2 L24 11 L32 2 L37 3 L26 14 Z" fill="url(#samuraiGold)" stroke="#78350f" strokeWidth="0.9" />
      <circle cx="24" cy="13" r="2.6" fill="#fef08a" stroke="#b45309" strokeWidth="0.9" />
    </svg>
  );
}

export function KobanIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse cx="12" cy="12" rx="7.5" ry="10.2" fill="#facc15" stroke="#78350f" strokeWidth="1.8" />
      <ellipse cx="12" cy="12" rx="5.2" ry="7.8" fill="#fef08a" opacity="0.55" />
      <line x1="8" y1="8.5" x2="16" y2="8.5" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="7.5" y1="12" x2="16.5" y2="12" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="8" y1="15.5" x2="16" y2="15.5" stroke="#b45309" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function SengokuWeaponIcon({
  weaponId,
  className = 'h-6 w-6',
}: {
  weaponId: SengokuWeaponId | string;
  className?: string;
}) {
  switch (weaponId) {
    case 'weapon_katana_soyo':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M7 29 Q17 20 29 5 Q24 19 10 31 Z" fill="#fef08a" stroke="#78350f" strokeWidth="1.3" />
          <line x1="8" y1="24" x2="13" y2="29" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="5" y1="31" x2="10" y2="26" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'weapon_matchlock':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M4 21 L12 19 L14 26 L6 28 Z" fill="#7c2d12" stroke="#1e293b" strokeWidth="1.2" />
          <rect x="11" y="15" width="21" height="4.2" rx="1" fill="#334155" stroke="#facc15" strokeWidth="1.1" />
          <circle cx="15" cy="14" r="2.2" fill="#facc15" />
          <circle cx="31" cy="17" r="2.4" fill="#fde047" />
        </svg>
      );
    case 'weapon_hama_bow':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M12 5 Q26 18 12 31" fill="none" stroke="#facc15" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="12" y1="6" x2="12" y2="30" stroke="#e2e8f0" strokeWidth="1.1" />
          <line x1="7" y1="18" x2="31" y2="18" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="33,18 26,14 26,22" fill="#ffffff" />
        </svg>
      );
    case 'weapon_fuma_shuriken':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon
            points="18,3 21.5,14.5 33,18 21.5,21.5 18,33 14.5,21.5 3,18 14.5,14.5"
            fill="#e2e8f0"
            stroke="#0284c7"
            strokeWidth="1.4"
          />
          <circle cx="18" cy="18" r="3.4" fill="#facc15" stroke="#0f172a" strokeWidth="1.2" />
        </svg>
      );
    case 'weapon_onibi_cannon':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="6" y="13" width="21" height="10" rx="3" fill="#451a03" stroke="#f97316" strokeWidth="1.5" />
          <rect x="24" y="11" width="5" height="14" rx="1.5" fill="#facc15" />
          <circle cx="14" cy="18" r="3.2" fill="#fb923c" />
          <path d="M5 24 L11 24 L9 29 L4 29 Z" fill="#7c2d12" />
        </svg>
      );
    case 'weapon_naginata':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <line x1="6" y1="30" x2="21" y2="15" stroke="#b45309" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M19 17 Q26 7 32 5 Q30 14 21 19 Z" fill="#67e8f9" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="20" cy="16" r="2.2" fill="#facc15" />
        </svg>
      );
    case 'weapon_raijin_blade':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="13" fill="none" stroke="#60a5fa" strokeWidth="1.8" strokeDasharray="4 3" />
          <polygon points="20,4 11,19 18,19 15,32 25,16 18,16" fill="#fef08a" stroke="#0284c7" strokeWidth="1.2" />
        </svg>
      );
    case 'weapon_kusarigama':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="9" cy="27" r="2.6" fill="none" stroke="#94a3b8" strokeWidth="1.6" />
          <circle cx="14" cy="22" r="2.4" fill="none" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="16" y1="20" x2="25" y2="11" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M25 11 Q17 5 9 11 Q17 11 23 14 Z" fill="#e9d5ff" stroke="#7e22ce" strokeWidth="1.3" />
        </svg>
      );
    case 'weapon_onibi_pool':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="12" fill="#3b0764" stroke="#c084fc" strokeWidth="1.8" />
          <polygon
            points="18,8 21,15 28,15 22.5,19.5 24.5,27 18,22.5 11.5,27 13.5,19.5 8,15 15,15"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.4"
          />
          <circle cx="18" cy="18" r="2.8" fill="#f0abfc" />
        </svg>
      );
    case 'weapon_ofuda':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <polygon points="11,5 25,5 25,31 18,27 11,31" fill="#fefce8" stroke="#b45309" strokeWidth="1.5" />
          <polygon points="18,9 20,14 25,14 21,17 22.5,22 18,19 13.5,22 15,17 11,14 16,14" fill="#ef4444" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <ellipse cx="18" cy="18" rx="9" ry="12" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
        </svg>
      );
  }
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
  const accent = def?.accentColor ?? '#facc15';
  const secondary = def?.secondaryColor ?? '#ef4444';

  if (cat === 'primary') {
    if (shape === 'cannon' || shape === 'missile' || shape === 'flamer' || shape === 'sniper') {
      return <SengokuWeaponIcon weaponId="weapon_onibi_cannon" className={className} />;
    }
    if (shape === 'pulse' || shape === 'beam' || shape === 'helix' || shape === 'gatling') {
      return <SengokuWeaponIcon weaponId="weapon_hama_bow" className={className} />;
    }
    if (shape === 'boomerang') {
      return <SengokuWeaponIcon weaponId="weapon_kusarigama" className={className} />;
    }
    if (shape === 'shotgun' || shape === 'twin' || shape === 'railgun') {
      return <SengokuWeaponIcon weaponId="weapon_matchlock" className={className} />;
    }
    return <SengokuWeaponIcon weaponId="weapon_katana_soyo" className={className} />;
  }

  if (cat === 'bullet') {
    // 勾玉アイコン
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path
          d="M19 6 C26 6 29 12 26 19 C23 25 14 31 10 26 C15 24 17 20 14 16 C11 12 13 6 19 6 Z"
          fill={accent}
          stroke="#0f172a"
          strokeWidth="1.6"
        />
        <circle cx="19.5" cy="11.5" r="2.3" fill="#0f172a" />
      </svg>
    );
  }

  if (cat === 'subweapon') {
    if (equipmentId.includes('frost')) {
      return <SengokuWeaponIcon weaponId="weapon_fuma_shuriken" className={className} />;
    }
    if (equipmentId.includes('emp')) {
      // 雷太鼓
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="11" fill="#dc2626" stroke="#facc15" strokeWidth="2" />
          <circle cx="18" cy="18" r="6" fill="#fef08a" />
          <circle cx="18" cy="18" r="2.5" fill="#1e293b" />
        </svg>
      );
    }
    return <SengokuWeaponIcon weaponId="weapon_ofuda" className={className} />;
  }

  if (cat === 'armor') {
    // 和風大鎧胴丸アイコン
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path d="M8 9 L28 9 L30 23 L26 30 L10 30 L6 23 Z" fill="#1e293b" stroke={accent} strokeWidth="1.6" />
        <line x1="8" y1="16" x2="28" y2="16" stroke={secondary} strokeWidth="2" />
        <line x1="8" y1="22" x2="28" y2="22" stroke={secondary} strokeWidth="2" />
        <path d="M6 10 L12 10 L10 17 L5 16 Z" fill={accent} />
        <path d="M30 10 L24 10 L26 17 L31 16 Z" fill={accent} />
      </svg>
    );
  }

  if (cat === 'summon') {
    // 陰陽式神札＋守護霊アイコン
    return (
      <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
        <path d="M18 5 L31 17 L24 20 L18 14 L12 20 L5 17 Z" fill={accent} stroke="#0f172a" strokeWidth="1.2" />
        <rect x="13" y="14" width="10" height="15" rx="1.5" fill="#fefce8" stroke={secondary} strokeWidth="1.5" />
        <circle cx="18" cy="21" r="2.6" fill="#dc2626" />
      </svg>
    );
  }

  // soldier: 陣笠アイコン
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M4 18 L18 7 L32 18 Z" fill="#1e3a8a" stroke="#facc15" strokeWidth="1.5" />
      <path d="M10 30 Q10 21 18 21 Q26 21 26 30 Z" fill="#1e293b" stroke={accent} strokeWidth="1.4" />
    </svg>
  );
}
