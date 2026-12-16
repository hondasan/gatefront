import { Home, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';

export function GameOverModal() {
  const summary = useGameStore((s) => s.hud.runSummary);
  if (!summary) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-md overflow-hidden rounded-xl border-t-2 border-t-amber-400 p-6">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-20 opacity-85" />
        <div className="text-center">
          {summary.isNewBest && (
            <div className="mx-auto mb-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-black text-slate-950">
              <Trophy className="h-3.5 w-3.5" />
              <span>自己ベスト更新!</span>
            </div>
          )}
          <h2 className="text-2xl font-black text-white">作戦終了</h2>
          <p className="mt-0.5 text-xs text-sky-200">戦果とポイントが精算されました</p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg border border-sky-400/25 bg-slate-900/80 p-3">
            <div className="text-slate-400">最終スコア</div>
            <div className="mt-0.5 font-mono text-lg font-black text-white">
              {summary.score.toLocaleString()} <span className="text-xs text-amber-300">PTS</span>
            </div>
          </div>
          <div className="rounded-lg border border-amber-400/35 bg-amber-500/15 p-3">
            <div className="text-amber-200">獲得ポイント</div>
            <div className="mt-0.5 font-mono text-lg font-black text-amber-300">
              +★ {summary.earnedPoints}
            </div>
          </div>
          <div className="rounded-lg border border-sky-400/20 bg-slate-900/75 p-2.5">
            <div className="text-slate-400">進行距離</div>
            <div className="font-bold text-sky-200">{summary.distance} m</div>
          </div>
          <div className="rounded-lg border border-sky-400/20 bg-slate-900/75 p-2.5">
            <div className="text-slate-400">ボス撃破 / 生存</div>
            <div className="font-bold text-sky-200">
              ×{summary.bossKills} / {summary.durationSec}秒
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => gameEngine.startNewRun()}
            className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 py-3 text-sm font-black text-slate-950 hover:brightness-105"
          >
            <RotateCcw className="h-4 w-4" />
            <span>もう一度出撃</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                gameEngine.returnToTitle();
                gameStore.setModal('baseUpgrade');
              }}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-slate-900 py-2.5 text-xs font-bold text-sky-100 hover:bg-slate-800"
            >
              <Wrench className="h-4 w-4 text-amber-300" />
              <span>基地強化</span>
            </button>
            <button
              type="button"
              onClick={() => gameEngine.returnToTitle()}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-slate-900 py-2.5 text-xs font-bold text-sky-100 hover:bg-slate-800"
            >
              <Home className="h-4 w-4" />
              <span>タイトルへ</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
