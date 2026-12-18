import { Box, RotateCcw, Trophy, X } from 'lucide-react';
import { EQUIPMENT_LIST } from '../game/data/equipment';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';

export function BattleRecordModal() {
  const save = useGameStore((s) => s.save);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div className="hud-panel relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border-t-2 border-t-amber-400">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="flex items-center justify-between border-b border-sky-400/25 px-5 py-3.5">
          <div>
            <div className="text-[10px] font-black tracking-widest text-sky-300">
              COMBAT ARCHIVE · LEADERBOARD
            </div>
            <h2 className="text-lg font-black text-white">戦闘記録 ＆ 装備図鑑</h2>
          </div>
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

        <div className="scroll-area flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* 最高スコア ヒーローカード */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-400/40 bg-gradient-to-r from-slate-900/95 via-sky-950/75 to-slate-900/95 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-[11px] font-black tracking-wider text-amber-300">
                PERSONAL BEST SCORE
              </div>
              <div className="mt-0.5 font-mono text-3xl font-black text-amber-300">
                {save.records.bestScore.toLocaleString()}{' '}
                <span className="text-sm text-amber-200">PTS</span>
              </div>
              <div className="mt-1 text-xs text-sky-200">
                最長距離 {save.records.bestDistance} m · 最多ボス ×{save.records.bestBossKills} ·
                総出撃 {save.records.totalRuns} 回
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                gameEngine.audio.playClick();
                gameStore.setModal('codex');
              }}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-sky-400 px-4 py-2.5 text-sm font-black text-slate-950 shadow hover:brightness-105"
            >
              <Box className="h-4 w-4" />
              <span>装備図鑑 ({save.codexUnlocked.length}/{EQUIPMENT_LIST.length})</span>
            </button>
          </div>

          {/* 途中再開カード */}
          {save.activeRunSnapshot && (
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-emerald-400/60 bg-emerald-950/50 p-3.5 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-black text-emerald-300">
                  中断中の出撃セーブがあります
                </div>
                <div className="text-xs text-emerald-100/90">
                  距離 {save.activeRunSnapshot.distance}m · スコア{' '}
                  {save.activeRunSnapshot.score.toLocaleString()} PTS · ボス撃破 ×
                  {save.activeRunSnapshot.bossKills}
                </div>
              </div>
              <button
                type="button"
                onClick={() => gameEngine.resumeFromSnapshot(save.activeRunSnapshot!)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-2 text-sm font-black text-slate-950 hover:brightness-105"
              >
                <RotateCcw className="h-4 w-4" />
                <span>途中再開する</span>
              </button>
            </div>
          )}

          {/* 累計戦績 */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { label: '最長生存時間', value: `${save.records.longestRunSec} 秒` },
              { label: '前回生存時間', value: `${save.records.lastRunSec} 秒` },
              { label: '獲得累計小判', value: `${save.profile.totalPointsEarned.toLocaleString()} 両` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-sky-400/20 bg-slate-900/70 p-2.5"
              >
                <div className="text-[11px] text-slate-400">{item.label}</div>
                <div className="mt-0.5 text-sm font-black text-white">{item.value}</div>
              </div>
            ))}
          </div>

          {/* 全体ランキング */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-sm font-black text-amber-300">
              <Trophy className="h-4 w-4" />
              <span>全体順位と自分の記録（ローカルスナップショット）</span>
            </div>
            <div className="space-y-1">
              {save.localLeaderboard.map((entry, idx) => (
                <div
                  key={`${entry.nickname}_${idx}`}
                  className={`flex items-center justify-between rounded px-3 py-1.5 text-xs ${
                    !entry.isSeed
                      ? 'border border-amber-400/50 bg-amber-500/15 font-bold text-amber-200'
                      : 'bg-slate-900/60 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 text-center font-black text-sky-300">#{idx + 1}</span>
                    <span>{entry.nickname}</span>
                    {!entry.isSeed && (
                      <span className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[10px] text-amber-200">
                        自分
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 font-mono">
                    <span className="text-slate-400">{entry.distance}m</span>
                    <span className="text-amber-300">ボス×{entry.bossKills}</span>
                    <span className="font-black text-white">{entry.score.toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
