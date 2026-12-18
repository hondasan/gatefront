import { Flame, Home, Play, Settings, Shield } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import { EquipmentIcon, KobanIcon, RelicIcon, SengokuWeaponIcon } from './EquipmentIcons';

export function PauseModal() {
  const hud = useGameStore((s) => s.hud);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-3 backdrop-blur-sm">
      <div className="hud-panel relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border-t-2 border-t-amber-400 p-5 text-center shadow-2xl">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-20 opacity-85" />
        <h2 className="text-xl font-black tracking-wide text-white">小休止中</h2>
        <p className="mt-0.5 text-xs text-amber-200/85">
          {hud.stageName} ・ {Math.floor(hud.distance)}m ・ 所持小判{' '}
          <span className="font-mono font-black text-amber-300">{hud.kobanRun}</span>
        </p>

        {/* 一時停止メニュー内のみ表示の詳細軍勢ステータス */}
        <div className="mt-3.5 rounded-xl border border-amber-400/25 bg-stone-900/85 p-3 text-left">
          <div className="mb-2 flex items-center justify-between text-[11px] font-black text-amber-300">
            <span>
              軍勢詳細 ・ {hud.captainTitle ?? '若武者'} (進化 {hud.captainEvolutionTier}/11)
            </span>
            <span className="inline-flex items-center gap-1 font-mono">
              <KobanIcon className="h-3.5 w-3.5" />
              {hud.kobanTotal.toLocaleString()} 両
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">攻撃力</div>
              <div className="font-mono font-black text-amber-200">{hud.damagePct}%</div>
            </div>
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">連射速度</div>
              <div className="font-mono font-black text-cyan-200">{hud.fireRatePct}%</div>
            </div>
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">射程</div>
              <div className="font-mono font-black text-emerald-200">{hud.rangeValue}</div>
            </div>
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">会心率</div>
              <div className="font-mono font-black text-rose-200">{hud.critChancePct}%</div>
            </div>
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">移動速度</div>
              <div className="font-mono font-black text-sky-200">{hud.moveSpeedPct}%</div>
            </div>
            <div className="rounded-lg border border-stone-700/80 bg-stone-950/75 px-2 py-1.5">
              <div className="text-[10px] text-slate-400">蘇生護符</div>
              <div className="font-mono font-black text-yellow-200">
                残 {hud.phoenixRevivesLeft} 回
              </div>
            </div>
          </div>

          {/* 装備武器 */}
          {hud.equippedWeapons.length > 0 && (
            <div className="mt-2.5 border-t border-stone-800 pt-2">
              <div className="mb-1 text-[10px] font-bold text-slate-400">
                装備中の和風武器 ({hud.equippedWeapons.length}/6)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {hud.equippedWeapons.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-stone-950/80 px-2 py-1"
                  >
                    <SengokuWeaponIcon weaponId={w.id} className="h-5 w-5 shrink-0" />
                    <div className="min-w-0 flex-1 truncate text-[11px] font-bold text-white">
                      {w.name}
                    </div>
                    <span
                      className={`text-[10px] font-black ${
                        w.awakened ? 'text-yellow-300' : 'text-amber-200'
                      }`}
                    >
                      {w.awakened ? '奥義' : `Lv.${w.level}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 秘宝 */}
          {(hud.equippedRelics?.length ?? 0) > 0 && (
            <div className="mt-2 border-t border-stone-800 pt-2">
              <div className="mb-1 text-[10px] font-bold text-slate-400">
                所持秘宝 ({hud.equippedRelics?.length ?? 0}/6)
              </div>
              <div className="flex flex-wrap gap-1">
                {hud.equippedRelics!.map((r) => (
                  <div
                    key={r.id}
                    className="inline-flex items-center gap-1 rounded border border-cyan-400/35 bg-stone-950/85 px-1.5 py-0.5 text-[10px] text-cyan-100"
                  >
                    <RelicIcon relicId={r.id} className="h-3.5 w-3.5" />
                    <span>{r.name}</span>
                    <span className="font-mono text-amber-300">Lv.{r.level}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 召喚式神・加護 */}
          {hud.equippedSummary.length > 0 && (
            <div className="mt-2 border-t border-stone-800 pt-2">
              <div className="mb-1 text-[10px] font-bold text-slate-400">式神・加護</div>
              <div className="flex flex-wrap gap-1">
                {hud.equippedSummary.map((eq) => (
                  <div
                    key={eq.id}
                    className="inline-flex items-center gap-1 rounded border border-cyan-400/30 bg-stone-950/80 px-1.5 py-0.5 text-[10px] text-cyan-100"
                  >
                    <EquipmentIcon equipmentId={eq.id} className="h-3.5 w-3.5" />
                    <span>{eq.name}</span>
                    <span className="font-mono text-amber-300">Lv.{eq.level}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 妖魔の契約 / 連携 */}
          {(hud.activeContracts.length > 0 || hud.activeSynergies.length > 0) && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-stone-800 pt-2">
              {hud.activeContracts.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded border border-purple-400/50 bg-purple-950/60 px-2 py-0.5 text-[10px] font-bold text-purple-200"
                >
                  <Flame className="h-3 w-3 text-purple-300" />
                  {c.name}
                  {c.remainingSec !== null ? ` (${Math.ceil(c.remainingSec)}s)` : ''}
                </span>
              ))}
              {hud.activeSynergies.map((syn) => (
                <span
                  key={syn.id}
                  className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-200"
                >
                  <Shield className="h-3 w-3 text-amber-300" />
                  {syn.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              (e.currentTarget as HTMLButtonElement).blur();
              gameEngine.audio.playClick();
              gameEngine.resumeGame();
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-black text-stone-950 transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-stone-950" />
            <span>戦場へ戻る</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameStore.setModal('settings');
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-600 bg-stone-900 py-2.5 text-xs font-bold text-slate-100 hover:bg-stone-800"
            >
              <Settings className="h-4 w-4 text-amber-300" />
              <span>設定</span>
            </button>

            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameEngine.returnToTitle();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/55 py-2.5 text-xs font-bold text-rose-100 hover:bg-rose-900/60"
            >
              <Home className="h-4 w-4 text-rose-300" />
              <span>退却</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
