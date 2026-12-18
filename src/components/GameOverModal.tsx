import { Home, RotateCcw, Sparkles, Trophy, Wrench } from 'lucide-react';
import { hasAnyAffordableUpgrade } from '../game/data/baseUpgrades';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import { KobanIcon } from './EquipmentIcons';

export function GameOverModal() {
  const summary = useGameStore((s) => s.hud.runSummary);
  const save = useGameStore((s) => s.save);
  if (!summary) return null;

  const canUpgrade = hasAnyAffordableUpgrade(save);
  const remainingToBoss = Math.max(0, Math.round(summary.nextBossDistance - summary.distance));
  const stageSegment = 750;
  const stageStart = Math.max(0, summary.nextBossDistance - stageSegment);
  const progressRatio = Math.max(
    0.04,
    Math.min(1, (summary.distance - stageStart) / stageSegment),
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/82 p-3 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-md overflow-hidden rounded-2xl border-t-2 border-t-rose-500 p-5 text-center shadow-2xl">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="text-[11px] font-black tracking-[0.22em] text-rose-300">
          出陣記録
        </div>
        <h2 className="mt-1 text-2xl font-black text-white">合戦終了</h2>

        {summary.isNewBest && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-0.5 text-xs font-black text-amber-200">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            <span>最高戦果を更新！</span>
          </div>
        )}

        {/* 次の大妖怪までの現在地バー */}
        <div className="mt-3.5 rounded-xl border border-amber-400/30 bg-stone-900/90 p-3 text-left">
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-amber-200">
              現在地 {Math.floor(summary.distance)}m
            </span>
            <span className="text-rose-300">
              {remainingToBoss > 0
                ? `${summary.nextBossName}まであと ${remainingToBoss}m！`
                : `${summary.nextBossName} 到達！`}
            </span>
          </div>
          <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-rose-400 transition-all"
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-400">
            <span>{stageStart}m</span>
            <span>● 現在地</span>
            <span>👹 {summary.nextBossDistance}m</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-stone-700 bg-stone-900/85 p-2.5">
            <div className="text-slate-400">最終戦果</div>
            <div className="mt-0.5 font-mono text-lg font-black text-white">
              {summary.score.toLocaleString()} <span className="text-xs text-amber-300">点</span>
            </div>
          </div>
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 p-2.5">
            <div className="text-amber-200">持ち帰り小判</div>
            <div className="mt-0.5 inline-flex items-center justify-center gap-1 font-mono text-lg font-black text-amber-300">
              <KobanIcon className="h-5 w-5" />
              +{summary.earnedKoban} 両
            </div>
          </div>
          <div className="rounded-xl border border-stone-700/70 bg-stone-900/70 p-2">
            <div className="text-slate-400">進軍距離</div>
            <div className="font-mono text-sm font-black text-cyan-200">
              {Math.floor(summary.distance)} m
            </div>
          </div>
          <div className="rounded-xl border border-stone-700/70 bg-stone-900/70 p-2">
            <div className="text-slate-400">大妖怪撃破 / 時間</div>
            <div className="font-mono text-sm font-black text-amber-200">
              ×{summary.bossKills} ・ {Math.floor(summary.durationSec)}s
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              (e.currentTarget as HTMLButtonElement).blur();
              gameEngine.audio.playClick();
              gameEngine.startNewRun();
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-black text-stone-950 shadow-lg transition hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4" />
            <span>もう一度出陣</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameEngine.returnToTitle();
                gameStore.setModal('baseUpgrade');
              }}
              className={`relative flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-black transition ${
                canUpgrade
                  ? 'border-amber-300 bg-amber-500/20 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)] hover:bg-amber-500/30'
                  : 'border-stone-700 bg-stone-900 text-slate-200 hover:bg-stone-800'
              }`}
            >
              <Wrench className="h-4 w-4 text-amber-300" />
              <span>本陣強化</span>
              {canUpgrade && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950 animate-pulse">
                  <Sparkles className="h-2.5 w-2.5" />
                  強化可能！
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameEngine.returnToTitle();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 py-2.5 text-xs font-bold text-slate-100 hover:bg-stone-800"
            >
              <Home className="h-4 w-4 text-slate-300" />
              <span>陣地へ戻る</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
