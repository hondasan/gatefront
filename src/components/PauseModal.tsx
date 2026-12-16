import { Home, Play, Settings } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore } from '../store/useGameStore';

export function PauseModal() {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-sm overflow-hidden rounded-xl border-t-2 border-t-amber-400 p-6 text-center">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-20 opacity-85" />
        <h2 className="text-xl font-black text-white">一時停止中</h2>
        <p className="mt-1 text-xs text-sky-200">作戦を休止しています</p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => gameEngine.resumeGame()}
            className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-500 py-3 text-sm font-black text-slate-950 hover:brightness-105"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            <span>戦闘を再開</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.playClick();
              gameStore.setModal('settings');
            }}
            className="flex items-center justify-center gap-2 rounded-lg border border-sky-400/40 bg-slate-900 py-2.5 text-sm font-bold text-sky-100 hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
            <span>設定</span>
          </button>
          <button
            type="button"
            onClick={() => gameEngine.returnToTitle()}
            className="flex items-center justify-center gap-2 rounded-lg border border-rose-400/40 bg-rose-950/40 py-2.5 text-sm font-bold text-rose-200 hover:bg-rose-950/70"
          >
            <Home className="h-4 w-4" />
            <span>タイトルへ戻る</span>
          </button>
        </div>
      </div>
    </div>
  );
}
