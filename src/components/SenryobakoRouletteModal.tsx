import { useEffect, useMemo, useState } from 'react';
import type { RouletteRewardItem, SengokuWeaponId } from '../game/data/types';
import { SENGOKU_WEAPONS } from '../game/data/sengokuWeapons';
import { gameEngine } from '../game/engine/GameEngine';
import { useGameStore } from '../store/useGameStore';
import { EquipmentIcon, KobanIcon, SengokuWeaponIcon } from './EquipmentIcons';

const TIER_META = {
  1: {
    badge: '千両箱・壱連',
    heading: '武具見聞',
    sub: '壱つの加護を授かる',
    border: 'border-amber-400/70',
    glow: 'from-amber-500/25 via-stone-950/95 to-stone-950',
    titleColor: 'text-amber-200',
  },
  3: {
    badge: '大当たり！参連',
    heading: '金光燦然・参連',
    sub: '参つの武具・式神が舞い降りる！',
    border: 'border-amber-300',
    glow: 'from-amber-400/35 via-yellow-950/80 to-stone-950',
    titleColor: 'text-yellow-300',
  },
  5: {
    badge: '天下無双！！伍連',
    heading: '天下無双・伍連奥義',
    sub: '伍連強化 ＋ 体力全快の極み！',
    border: 'border-yellow-200',
    glow: 'from-yellow-300/40 via-rose-950/80 to-stone-950',
    titleColor: 'text-yellow-200',
  },
} as const;

function RewardVisual({ item }: { item: RouletteRewardItem }) {
  if (item.kind === 'koban_bonus') {
    return <KobanIcon className="h-10 w-10" />;
  }
  if (item.weaponId) {
    return <SengokuWeaponIcon weaponId={item.weaponId} className="h-10 w-10" />;
  }
  if (item.equipmentId) {
    return <EquipmentIcon equipmentId={item.equipmentId} className="h-10 w-10" />;
  }
  return <KobanIcon className="h-10 w-10" />;
}

export function SenryobakoRouletteModal() {
  const session = useGameStore((s) => s.rouletteSession);
  const [phase, setPhase] = useState<'rolling' | 'revealed'>('rolling');
  const [spinTick, setSpinTick] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);

  const previewWeapons = useMemo<SengokuWeaponId[]>(
    () => SENGOKU_WEAPONS.map((w) => w.id),
    [],
  );

  useEffect(() => {
    if (!session) return;
    setPhase('rolling');
    setSpinTick(0);
    setRevealedCount(0);

    const totalTicks = session.tier === 5 ? 14 : session.tier === 3 ? 11 : 8;
    let current = 0;
    const interval = window.setInterval(() => {
      current += 1;
      setSpinTick(current);
      gameEngine.audio.playTaikoRollTick(Math.min(1, current / totalTicks));
      if (current >= totalTicks) {
        window.clearInterval(interval);
        setPhase('revealed');
        setRevealedCount(session.rewards.length);
        gameEngine.audio.playRouletteWin(session.tier);
      }
    }, 85);

    return () => window.clearInterval(interval);
  }, [session]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!session) return;
        if (phase === 'rolling') {
          setPhase('revealed');
          setRevealedCount(session.rewards.length);
          gameEngine.audio.playRouletteWin(session.tier);
        } else {
          gameEngine.completeRouletteSession();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, session]);

  if (!session) return null;
  const meta = TIER_META[session.tier];

  const handlePanelClick = () => {
    if (phase === 'rolling') {
      setPhase('revealed');
      setRevealedCount(session.rewards.length);
      gameEngine.audio.playRouletteWin(session.tier);
    }
  };

  const activePreviewId = previewWeapons[spinTick % previewWeapons.length];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/82 p-3 backdrop-blur-sm"
      onClick={handlePanelClick}
    >
      <div
        className={`relative w-full max-w-lg overflow-hidden rounded-2xl border-2 ${meta.border} bg-gradient-to-b ${meta.glow} p-4 text-center shadow-[0_0_50px_rgba(245,158,11,0.35)] sm:p-5`}
      >
        {/* 扇子（折り扇）風の和風放射飾り */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 h-44 w-72 -translate-x-1/2 rounded-t-full border-t-4 border-amber-400/50 bg-[repeating-conic-gradient(from_-70deg_at_50%_100%,rgba(251,191,36,0.16)_0deg_12deg,rgba(120,53,15,0.08)_12deg_24deg)] opacity-90"
        />

        {/* 五連紙吹雪演出 */}
        {phase === 'revealed' && session.tier >= 3 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: session.tier === 5 ? 18 : 10 }, (_, idx) => (
              <span
                key={idx}
                style={{
                  left: `${((idx * 19) % 92) + 4}%`,
                  top: `${((idx * 23) % 45) + 5}%`,
                }}
                className={`absolute h-2 w-1.5 rotate-45 animate-pulse rounded-xs ${
                  idx % 3 === 0 ? 'bg-amber-300' : idx % 3 === 1 ? 'bg-rose-400' : 'bg-yellow-100'
                }`}
              />
            ))}
          </div>
        )}

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-stone-950/85 px-3 py-0.5 text-[11px] font-black tracking-widest text-amber-300">
            <span>{meta.badge}</span>
            {session.fullHeal && (
              <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[10px] text-emerald-200">
                体力全快
              </span>
            )}
          </div>

          <h2 className={`mt-1.5 text-xl font-black tracking-wide sm:text-2xl ${meta.titleColor}`}>
            {meta.heading}
          </h2>
          <p className="text-[11px] font-bold text-amber-100/80">{meta.sub}</p>

          {/* 中央 千両箱＋回転リール */}
          {phase === 'rolling' ? (
            <div className="my-5 flex flex-col items-center justify-center gap-3">
              <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-amber-300 bg-stone-900/90 shadow-[0_0_28px_rgba(251,191,36,0.45)]">
                <img
                  src="./sprites/obj_treasure_chest.png"
                  alt="千両箱"
                  className="h-14 w-14 animate-bounce object-contain"
                />
                <div className="absolute -right-2 -bottom-2 rounded-lg border border-amber-300 bg-stone-950 p-1 shadow">
                  <SengokuWeaponIcon weaponId={activePreviewId} className="h-8 w-8" />
                </div>
              </div>
              <div className="text-xs font-black tracking-widest text-amber-200 animate-pulse">
                太鼓鳴動中…（タップで即確定）
              </div>
            </div>
          ) : (
            <div
              className={`mt-4 grid gap-2 ${
                session.rewards.length >= 3 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              } max-h-[48dvh] overflow-y-auto pr-0.5`}
            >
              {session.rewards.slice(0, revealedCount).map((item) => (
                <div
                  key={item.id}
                  style={{ borderColor: item.accentColor }}
                  className="flex items-center gap-3 rounded-xl border bg-stone-900/90 p-2.5 text-left shadow-md"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-stone-950/90">
                    <RewardVisual item={item} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-black text-stone-950"
                        style={{ backgroundColor: item.accentColor }}
                      >
                        {item.subtitle}
                      </span>
                      {item.levelAfter && (
                        <span className="text-[10px] font-black text-amber-300">
                          Lv.{item.levelAfter}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-black text-white">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] text-amber-100/80">
                      {item.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                (e.currentTarget as HTMLButtonElement).blur();
                if (phase === 'rolling') {
                  setPhase('revealed');
                  setRevealedCount(session.rewards.length);
                  gameEngine.audio.playRouletteWin(session.tier);
                } else {
                  gameEngine.audio.playClick();
                  gameEngine.completeRouletteSession();
                }
              }}
              className="w-full rounded-xl border-2 border-amber-300 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 py-2.5 text-sm font-black tracking-wider text-stone-950 shadow-lg transition active:scale-95"
            >
              {phase === 'rolling' ? '即開錠する' : '戦場へ戻る（確定）'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
