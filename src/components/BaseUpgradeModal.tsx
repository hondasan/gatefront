import { Check, Coins, Lock, RotateCcw, Shield, Swords, X } from 'lucide-react';
import { useState } from 'react';
import {
  BASE_UPGRADES,
  computeTotalSpentKoban,
  getBaseUpgradeCost,
} from '../game/data/baseUpgrades';
import { SENGOKU_WEAPONS } from '../game/data/sengokuWeapons';
import { RELIC_MAP } from '../game/data/relics';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import { KobanIcon, SengokuWeaponIcon } from './EquipmentIcons';

export function BaseUpgradeModal() {
  const save = useGameStore((s) => s.save);
  const [tab, setTab] = useState<'stats' | 'weapons'>('stats');
  const [refundMsg, setRefundMsg] = useState<string | null>(null);

  const koban = save.profile.points;
  const spentTotal = computeTotalSpentKoban(save.baseUpgrades, save.unlockedWeapons);

  const handleRefund = () => {
    const refunded = gameStore.refundAllBaseUpgrades();
    if (refunded > 0) {
      gameEngine.audio.playGatePass(true);
      setRefundMsg(`小判 ${refunded.toLocaleString()} 両を全額返金しました！`);
      window.setTimeout(() => setRefundMsg(null), 2600);
    } else {
      gameEngine.audio.playAlert();
      setRefundMsg('返金できる強化がまだありません');
      window.setTimeout(() => setRefundMsg(null), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/85 p-3 backdrop-blur-md">
      <div className="hud-panel relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-t-2 border-t-amber-400 p-4 sm:p-5">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-20 opacity-85" />

        {/* ヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 pb-3">
          <div>
            <h2 className="text-lg font-black text-white sm:text-xl">本陣強化・武具蔵</h2>
            <p className="text-[11px] text-amber-200/80">
              小判を投じて永続強化。何度でも100%返金して振り直し可能！
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 font-mono text-xs font-black text-amber-200">
              <KobanIcon className="h-4 w-4" />
              <span>{koban.toLocaleString()} 両</span>
            </div>
            <button
              type="button"
              onClick={handleRefund}
              disabled={spentTotal <= 0}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-black transition ${
                spentTotal > 0
                  ? 'border-rose-400/60 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70'
                  : 'cursor-not-allowed border-stone-700 bg-stone-900/60 text-slate-500'
              }`}
              title="強化・解放に使った小判をすべて戻す"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>全額返金</span>
            </button>
            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameStore.setModal(null);
              }}
              className="rounded-lg border border-stone-700 bg-stone-900 p-1.5 text-slate-300 hover:bg-stone-800"
              aria-label="閉じる"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* タブ切替 */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.playClick();
              setTab('stats');
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-black transition ${
              tab === 'stats'
                ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                : 'border-stone-700 bg-stone-900/75 text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="h-4 w-4 text-amber-300" />
            <span>基礎能力（13種）</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.playClick();
              setTab('weapons');
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-black transition ${
              tab === 'weapons'
                ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                : 'border-stone-700 bg-stone-900/75 text-slate-400 hover:text-white'
            }`}
          >
            <Swords className="h-4 w-4 text-amber-300" />
            <span>武器蔵・初期装備（16種）</span>
          </button>
        </div>

        {refundMsg && (
          <div className="mt-2 rounded-lg border border-emerald-400/50 bg-emerald-950/70 px-3 py-1.5 text-center text-xs font-bold text-emerald-200">
            {refundMsg}
          </div>
        )}

        {/* コンテンツ一覧 */}
        <div className="mt-3 flex-1 overflow-y-auto pr-1">
          {tab === 'stats' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BASE_UPGRADES.map((u) => {
                const lv = save.baseUpgrades[u.id] ?? 0;
                const cost = getBaseUpgradeCost(u.id, lv);
                const isMax = lv >= u.maxLevel || cost === null;
                const canAfford = !isMax && cost !== null && koban >= cost;

                return (
                  <div
                    key={u.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 ${
                      canAfford
                        ? 'border-amber-400/60 bg-stone-900/95'
                        : 'border-stone-700/70 bg-stone-900/75'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-black text-white sm:text-sm">
                          {u.name}
                        </span>
                        <span className="shrink-0 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-black text-amber-200">
                          Lv.{lv}/{u.maxLevel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                        {u.description}
                      </p>
                      <div className="mt-1 flex gap-1">
                        {Array.from({ length: u.maxLevel }, (_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 flex-1 rounded-full ${
                              idx < lv ? 'bg-amber-400' : 'bg-stone-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => {
                        const ok = gameStore.buyBaseUpgrade(u.id);
                        if (ok) gameEngine.audio.playGatePass(true);
                        else gameEngine.audio.playAlert();
                      }}
                      className={`shrink-0 rounded-lg border px-2.5 py-2 text-[11px] font-black transition ${
                        isMax
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : canAfford
                            ? 'border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 text-stone-950 shadow hover:brightness-110'
                            : 'cursor-not-allowed border-stone-700 bg-stone-800 text-slate-500'
                      }`}
                    >
                      {isMax ? (
                        '極'
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Coins className="h-3 w-3" />
                          {cost}
                        </span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SENGOKU_WEAPONS.map((w) => {
                const unlocked = save.unlockedWeapons.includes(w.id);
                const selected = save.selectedStartWeapon === w.id;
                const canAfford = !unlocked && koban >= w.unlockCost;

                return (
                  <div
                    key={w.id}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${
                      selected
                        ? 'border-amber-300 bg-amber-950/35 shadow-[0_0_16px_rgba(251,191,36,0.2)]'
                        : unlocked
                          ? 'border-stone-700 bg-stone-900/85'
                          : canAfford
                            ? 'border-amber-500/50 bg-stone-900/85'
                            : 'border-stone-800 bg-stone-950/75 opacity-80'
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-stone-950">
                      <SengokuWeaponIcon weaponId={w.id} className="h-8 w-8" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-black text-white sm:text-sm">
                          {w.name}
                        </span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black text-stone-950"
                          style={{ backgroundColor: w.accentColor }}
                        >
                          {w.shortTag}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-snug text-slate-300">
                        {w.description}
                      </p>
                      <div className="mt-0.5 text-[10px] font-bold text-amber-300">
                        超奥義：{w.awakeningName}（鍵：{RELIC_MAP[w.evolutionRelicId]?.name ?? '秘宝'}）
                      </div>
                      <div className="text-[9px] text-emerald-300/90">
                        {unlocked ? '解放済：初期装備選択＋永続威力+15%' : '解放で初期装備選択＆永続威力+15%（宝箱では未開放でも出現）'}
                      </div>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          gameEngine.audio.playClick();
                          gameStore.selectStartWeapon(w.id);
                        }}
                        className={`shrink-0 rounded-lg border px-2.5 py-2 text-[11px] font-black transition ${
                          selected
                            ? 'border-amber-300 bg-amber-400 text-stone-950'
                            : 'border-stone-600 bg-stone-800 text-amber-100 hover:bg-stone-700'
                        }`}
                      >
                        {selected ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Check className="h-3.5 w-3.5" />
                            初期装備
                          </span>
                        ) : (
                          '装備'
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          const ok = gameStore.unlockWeapon(w.id);
                          if (ok) {
                            gameStore.selectStartWeapon(w.id);
                            gameEngine.audio.playGatePass(true);
                          } else {
                            gameEngine.audio.playAlert();
                          }
                        }}
                        className={`shrink-0 rounded-lg border px-2.5 py-2 text-[11px] font-black transition ${
                          canAfford
                            ? 'border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 text-stone-950 hover:brightness-110'
                            : 'cursor-not-allowed border-stone-700 bg-stone-900 text-slate-500'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <Lock className="h-3 w-3" />
                          {w.unlockCost}両
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
