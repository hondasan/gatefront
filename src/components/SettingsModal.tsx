import { Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { QualityPreset } from '../game/data/types';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';

interface SettingsModalProps {
  onQualityChange: (quality: QualityPreset) => void;
}

export function SettingsModal({ onQualityChange }: SettingsModalProps) {
  const settings = useGameStore((s) => s.save.profile.settings);
  const backend = useGameStore((s) => s.rendererBackend);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-md overflow-hidden rounded-xl border-t-2 border-t-amber-400 p-5">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-20 opacity-85" />
        <div className="mb-4 flex items-center justify-between border-b border-sky-400/25 pb-3">
          <h2 className="text-lg font-black text-white">システム設定</h2>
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

        <div className="space-y-4 text-sm">
          {/* 画質 */}
          <div>
            <div className="mb-1.5 text-xs font-bold text-sky-200">3D 描画品質</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'low', label: '低（軽量）' },
                { id: 'medium', label: '中（標準）' },
                { id: 'high', label: '高（高精細）' },
              ] as const).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    gameEngine.audio.playClick();
                    gameStore.updateSettings({ quality: q.id });
                    onQualityChange(q.id);
                  }}
                  className={`rounded-lg border py-2 text-xs font-black transition ${
                    settings.quality === q.id
                      ? 'border-sky-300 bg-sky-400 text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400/50'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              描画方式:{' '}
              {backend === 'worker'
                ? 'OffscreenCanvas Worker（非同期）'
                : backend === 'main'
                  ? 'メインスレッド（自動フォールバック）'
                  : '初期化中'}
            </div>
          </div>

          {/* 音量・BGM */}
          <div className="flex items-center justify-between rounded-lg border border-sky-400/20 bg-slate-900/75 px-3.5 py-2.5">
            <div>
              <div className="font-bold text-white">全体ミュート</div>
              <div className="text-[11px] text-slate-400">すべてのSE・BGMを消音</div>
            </div>
            <button
              type="button"
              onClick={() => {
                gameStore.updateSettings({ muted: !settings.muted });
                gameEngine.syncAudioSettings();
              }}
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                settings.muted
                  ? 'bg-rose-500 text-white'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {settings.muted ? '消音中' : 'オン'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-sky-400/20 bg-slate-900/75 px-3.5 py-2.5">
            <div>
              <div className="font-bold text-white">シンセ BGM</div>
              <div className="text-[11px] text-slate-400">タイトル・道中・ボスの自動演奏</div>
            </div>
            <button
              type="button"
              onClick={() => {
                gameStore.updateSettings({ bgmEnabled: !(settings.bgmEnabled ?? true) });
                gameEngine.syncAudioSettings();
              }}
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                settings.bgmEnabled ?? true
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {settings.bgmEnabled ?? true ? 'オン' : 'オフ'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-sky-400/20 bg-slate-900/75 px-3.5 py-2.5">
            <div>
              <div className="font-bold text-white">PC キー操作ガイド</div>
              <div className="text-[11px] text-slate-400">画面下部の操作ヒント表示</div>
            </div>
            <button
              type="button"
              onClick={() =>
                gameStore.updateSettings({ showKeyGuide: !settings.showKeyGuide })
              }
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                settings.showKeyGuide
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {settings.showKeyGuide ? '表示' : '非表示'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-sky-400/20 bg-slate-900/75 px-3.5 py-2.5">
            <div>
              <div className="font-bold text-white">視覚軽減（フラッシュ抑制）</div>
              <div className="text-[11px] text-slate-400">画面明滅・発光を抑えて目に優しくする</div>
            </div>
            <button
              type="button"
              onClick={() =>
                gameStore.updateSettings({ reducedFlash: !(settings.reducedFlash ?? true) })
              }
              className={`rounded-lg px-3 py-1 text-xs font-black ${
                settings.reducedFlash ?? true
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {settings.reducedFlash ?? true ? 'オン' : 'オフ'}
            </button>
          </div>

          {/* セーブデータ初期化 */}
          <div className="border-t border-sky-400/20 pt-3">
            {confirmReset ? (
              <div className="flex items-center justify-between rounded-lg border border-rose-400/60 bg-rose-950/60 p-3 text-xs">
                <span className="font-bold text-rose-200">本当に初期化しますか？</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded bg-slate-800 px-2.5 py-1 font-bold text-slate-200"
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameStore.resetAllSave();
                      setConfirmReset(false);
                      gameEngine.syncAudioSettings();
                    }}
                    className="rounded bg-rose-500 px-2.5 py-1 font-black text-white"
                  >
                    削除実行
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 py-2 text-xs font-bold text-rose-300 hover:bg-rose-950/60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>セーブデータを初期化</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
