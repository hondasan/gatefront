import { ArrowUpCircle, X } from 'lucide-react';
import { BASE_UPGRADES, getBaseUpgradeCost } from '../game/data/baseUpgrades';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';

export function BaseUpgradeModal() {
  const save = useGameStore((s) => s.save);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div className="hud-panel relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border-t-2 border-t-amber-400">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="flex items-center justify-between border-b border-sky-400/25 px-5 py-3.5">
          <div>
            <div className="text-[10px] font-black tracking-widest text-amber-300">
              PERMANENT BASE UPGRADES · 通算 {save.records.totalRuns} 出撃
            </div>
            <h2 className="text-lg font-black text-white">基地強化</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1 text-sm font-black text-amber-300">
              ★ {save.profile.points.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameStore.setModal(null);
              }}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="scroll-area flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
          {BASE_UPGRADES.map((def) => {
            const currentLv = save.baseUpgrades[def.id];
            const currentVal =
              currentLv === 0
                ? def.baseValueLabel
                : def.levels[currentLv - 1]?.valueLabel ?? def.baseValueLabel;
            const nextLvInfo = def.levels[currentLv] ?? null;
            const cost = getBaseUpgradeCost(def.id, currentLv);
            const canAfford = cost !== null && save.profile.points >= cost;

            return (
              <div
                key={def.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-sky-400/25 bg-slate-900/80 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-white">{def.name}</span>
                    <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
                      Lv {currentLv} / {def.maxLevel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">{def.description}</p>

                  {/* 斜めカットセグメント進捗バー */}
                  <div className="mt-2 flex items-center gap-1.5">
                    {Array.from({ length: def.maxLevel }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-2.5 w-8 skew-x-[-18deg] border ${
                          idx < currentLv
                            ? 'border-emerald-300 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]'
                            : 'border-slate-700 bg-slate-950'
                        }`}
                      />
                    ))}
                    <div className="ml-2 flex items-center gap-1.5 text-xs font-bold">
                      <span className="text-slate-200">{currentVal}</span>
                      {nextLvInfo && (
                        <>
                          <span className="text-slate-500">→</span>
                          <span className="text-emerald-300">{nextLvInfo.valueLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {cost === null ? (
                  <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-center text-xs font-black text-emerald-300">
                    MAX 達成
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const res = gameStore.buyBaseUpgrade(def.id);
                      if (res.success) {
                        gameEngine.audio.playGatePass(true);
                      } else {
                        gameEngine.audio.playAlert();
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-black transition ${
                      canAfford
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:brightness-105 active:scale-95'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                    }`}
                  >
                    <ArrowUpCircle className="h-4 w-4" />
                    <span>強化 ★ {cost}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
