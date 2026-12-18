import {
  BookOpen,
  ChevronsRight,
  Crosshair,
  History,
  RotateCcw,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { hasAnyAffordableUpgrade } from '../game/data/baseUpgrades';
import { EQUIPMENT_LIST } from '../game/data/equipment';
import { SENGOKU_WEAPON_MAP } from '../game/data/sengokuWeapons';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import { KobanIcon, SengokuWeaponIcon } from './EquipmentIcons';

export function TitleScreen() {
  const save = useGameStore((s) => s.save);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(save.profile.nickname);

  const top10 = save.localLeaderboard.slice(0, 10);
  const leftCol = top10.slice(0, 5);
  const rightCol = top10.slice(5, 10);
  const hasSnapshot = Boolean(save.activeRunSnapshot);
  const canUpgrade = hasAnyAffordableUpgrade(save);
  const startWeapon = SENGOKU_WEAPON_MAP[save.selectedStartWeapon] ?? SENGOKU_WEAPON_MAP.weapon_katana_soyo;

  const handleSaveName = () => {
    gameStore.updateNickname(nameInput);
    setEditingName(false);
  };

  const toggleMute = () => {
    gameStore.updateSettings({ muted: !save.profile.settings.muted });
    gameEngine.syncAudioSettings();
  };

  const renderMedal = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-gradient-to-b from-amber-300 to-amber-500 text-[10px] font-black text-slate-950 shadow">
          1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-gradient-to-b from-slate-200 to-slate-400 text-[10px] font-black text-slate-950 shadow">
          2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-gradient-to-b from-orange-400 to-amber-700 text-[10px] font-black text-white shadow">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex h-5 w-5 items-center justify-center text-[11px] font-bold text-slate-400">
        {rank}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between overflow-hidden p-3 sm:p-5">
      {/* リアルタイム3D和風背景を活かす透過グラデーション */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/20 to-slate-950/65" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/45" />

      {/* 上部バー */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* 左上: プレイヤーバッジ */}
        <div className="hud-panel hud-cut-tr flex items-center gap-2.5 px-3 py-1.5 sm:px-3.5 sm:py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/50 bg-sky-950/90 text-sky-300 sm:h-10 sm:w-10">
            <Shield className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div>
            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveName();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={16}
                  autoFocus
                  onBlur={handleSaveName}
                  className="w-28 rounded border border-sky-400 bg-slate-900 px-2 py-0.5 text-xs font-bold text-white outline-none sm:w-32 sm:text-sm"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameInput(save.profile.nickname);
                  setEditingName(true);
                }}
                title="クリックしてニックネーム変更"
                className="text-left text-xs font-bold tracking-wide text-white hover:text-sky-300 sm:text-sm"
              >
                {save.profile.nickname}
              </button>
            )}
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 sm:text-xs">
              <KobanIcon className="h-3.5 w-3.5" />
              <span>{save.profile.points.toLocaleString()} 両（小判）</span>
            </div>
          </div>
        </div>

        {/* 右上: ユーティリティボタン */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.unlock();
              gameEngine.audio.playClick();
              gameStore.setModal('fieldGuide');
            }}
            className="hud-panel flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold text-sky-100 transition hover:border-sky-300 hover:bg-slate-800/90 sm:px-3"
          >
            <BookOpen className="h-4 w-4 text-sky-300" />
            <span>遊び方</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label="音量切替"
            className="hud-panel rounded-lg p-2 text-sky-100 transition hover:border-sky-300 hover:bg-slate-800/90"
          >
            {save.profile.settings.muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-sky-300" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.unlock();
              gameEngine.audio.playClick();
              gameStore.setModal('settings');
            }}
            aria-label="設定"
            className="hud-panel rounded-lg p-2 text-sky-100 transition hover:border-sky-300 hover:bg-slate-800/90"
          >
            <Settings className="h-4 w-4 text-sky-300" />
          </button>
        </div>
      </div>

      {/* メインエリア */}
      <div className="relative z-10 my-auto flex flex-col justify-between gap-3 md:flex-row md:items-center">
        {/* 中央左: GATEFRONT ロゴ＆出撃導線 */}
        <div className="flex max-w-md flex-col items-center gap-2.5 text-center md:items-start md:text-left">
          <div className="flex items-center gap-2 text-[10px] font-black tracking-[0.22em] text-amber-300 sm:text-xs">
            <span className="h-[2px] w-6 bg-red-500" />
            <span>戦国妖怪 · 3Dゲートランナー</span>
            <span className="h-[2px] w-6 bg-red-500" />
          </div>

          <h1 className="text-4xl font-black italic tracking-wider drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)] sm:text-6xl">
            <span className="bg-gradient-to-b from-amber-100 via-amber-300 to-orange-500 bg-clip-text text-transparent">
              GATE
            </span>
            <span className="bg-gradient-to-b from-rose-200 via-red-400 to-red-600 bg-clip-text text-transparent">
              FRONT
            </span>
          </h1>

          {/* メインCTA + サブ導線 */}
          <div className="flex w-full max-w-[300px] flex-col items-center gap-2 pt-1 md:items-stretch">
            <div className="hud-tag-trap flex items-center gap-1.5 border-t border-amber-400/60 bg-slate-950/90 px-3 py-0.5 text-[10px] font-black tracking-wider text-amber-200">
              <SengokuWeaponIcon weaponId={startWeapon.id} className="h-3.5 w-3.5" />
              <span>初期武器：{startWeapon.name}</span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                gameEngine.startNewRun();
              }}
              className="btn-chamfer btn-shimmer relative -mt-2 flex w-full items-center justify-center gap-2 border-b-4 border-red-800 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-500 px-6 py-3 text-lg font-black text-slate-950 shadow-[0_8px_28px_rgba(251,191,36,0.45)] transition hover:brightness-105 active:translate-y-0.5 sm:py-3.5"
            >
              <span>いざ出陣</span>
              <ChevronsRight className="h-5 w-5 stroke-[3]" />
            </button>

            {hasSnapshot && save.activeRunSnapshot && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  gameEngine.resumeFromSnapshot(save.activeRunSnapshot!);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/70 bg-emerald-950/85 px-4 py-2 text-xs font-black text-emerald-100 shadow transition hover:bg-emerald-900/90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  途中再開（{save.activeRunSnapshot.distance}m / 大妖怪×
                  {save.activeRunSnapshot.bossKills}）
                </span>
              </button>
            )}

            <div className="grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  gameEngine.audio.unlock();
                  gameEngine.audio.playClick();
                  gameStore.setModal('battleRecord');
                }}
                className="hud-panel flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black text-amber-100 transition hover:border-amber-300 hover:bg-slate-800/90 sm:text-sm"
              >
                <Crosshair className="h-4 w-4 text-amber-300" />
                <span>戦歴</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameEngine.audio.unlock();
                  gameEngine.audio.playClick();
                  gameStore.setModal('baseUpgrade');
                }}
                className={`hud-panel relative flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black text-amber-100 transition hover:border-amber-300 hover:bg-slate-800/90 sm:text-sm ${
                  canUpgrade ? 'border-amber-300/85 shadow-[0_0_16px_rgba(251,191,36,0.35)]' : ''
                }`}
              >
                <Wrench className="h-4 w-4 text-amber-300" />
                <span>本陣強化</span>
                {canUpgrade && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950 animate-pulse">
                    <Sparkles className="h-2.5 w-2.5" />
                    可能
                  </span>
                )}
              </button>
            </div>
          </div>

          <p className="rounded bg-slate-950/70 px-3 py-1 text-[11px] font-medium text-amber-100/90">
            ↔ 左右ドラッグ / 鳥居タップ / A・D 移動 · 自動射撃
          </p>
        </div>

        {/* 右側 / モバイル下部: ランキングパネル（PC=10行1列、モバイル=2列×5行） */}
        <div className="hud-panel hud-cut-tl relative w-full overflow-hidden border-t-2 border-t-amber-400 p-3 md:w-80 md:p-3.5">
          <div className="hazard-corner absolute top-0 right-0 h-2.5 w-14 opacity-80" />
          <div className="mb-2 flex items-center justify-between border-b border-sky-400/25 pb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-black text-white sm:text-sm">
              <Trophy className="h-4 w-4 text-amber-300" />
              <span>ランキング</span>
            </div>
            <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
              スナップショット
            </span>
          </div>

          {/* モバイル2カラム / PC1カラム */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] md:grid-cols-1 md:gap-y-1 md:text-xs">
            <div className="space-y-1">
              {leftCol.map((entry, i) => {
                const rank = i + 1;
                return (
                  <div
                    key={`${entry.nickname}_${rank}`}
                    className={`flex items-center justify-between rounded px-1.5 py-0.5 md:px-2 md:py-1 ${
                      !entry.isSeed
                        ? 'border border-amber-400/50 bg-amber-500/20 font-bold text-amber-200'
                        : 'bg-slate-900/55 text-slate-200'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {renderMedal(rank)}
                      <span
                        className={`truncate ${
                          rank === 1
                            ? 'font-black text-amber-300'
                            : rank === 2
                              ? 'font-bold text-slate-200'
                              : rank === 3
                                ? 'font-bold text-orange-300'
                                : ''
                        }`}
                      >
                        {entry.nickname}
                      </span>
                    </div>
                    <span className="ml-1 shrink-0 font-mono font-bold text-sky-200">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1">
              {rightCol.map((entry, i) => {
                const rank = i + 6;
                return (
                  <div
                    key={`${entry.nickname}_${rank}`}
                    className={`flex items-center justify-between rounded px-1.5 py-0.5 md:px-2 md:py-1 ${
                      !entry.isSeed
                        ? 'border border-amber-400/50 bg-amber-500/20 font-bold text-amber-200'
                        : 'bg-slate-900/55 text-slate-200'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      {renderMedal(rank)}
                      <span className="truncate">{entry.nickname}</span>
                    </div>
                    <span className="ml-1 shrink-0 font-mono font-bold text-sky-200">
                      {entry.score.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              gameEngine.audio.unlock();
              gameEngine.audio.playClick();
              gameStore.setModal('battleRecord');
            }}
            className="mt-2 flex w-full items-center justify-center gap-1 border-t border-sky-400/20 pt-1.5 text-[11px] font-bold text-sky-300 hover:text-amber-300"
          >
            <History className="h-3 w-3" />
            <span>全体順位と自分の記録を見る →</span>
          </button>
        </div>
      </div>

      {/* フッター補足 */}
      <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-300/85">
        <span>
          最高記録: {save.records.bestScore.toLocaleString()} PTS / {save.records.bestDistance} m
        </span>
        <span>図鑑収集: {save.codexUnlocked.length} / {EQUIPMENT_LIST.length}</span>
      </div>
    </div>
  );
}
