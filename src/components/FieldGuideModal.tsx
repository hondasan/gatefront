import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { FIELD_GUIDE_ENTRIES } from '../game/data/fieldGuide';
import type { FieldGuideEntry } from '../game/data/types';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore } from '../store/useGameStore';

const CATEGORIES: Array<'すべて' | FieldGuideEntry['category']> = [
  'すべて',
  '基礎操作',
  '戦術ギミック',
  '育成・装備',
  '高難度・記録',
];

export function FieldGuideModal() {
  const [category, setCategory] = useState<'すべて' | FieldGuideEntry['category']>('すべて');
  const [query, setQuery] = useState('');

  const filtered = FIELD_GUIDE_ENTRIES.filter((entry) => {
    if (category !== 'すべて' && entry.category !== category) return false;
    if (query.trim().length > 0) {
      const q = query.trim();
      return (
        entry.title.includes(q) ||
        entry.summary.includes(q) ||
        entry.details.includes(q) ||
        entry.number.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="hud-panel relative flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-t-2 border-t-amber-400">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="flex items-center justify-between border-b border-sky-400/25 px-5 py-3.5">
          <div>
            <h2 className="text-lg font-black text-white">遊び方ガイド（01〜27）</h2>
            <p className="text-xs text-sky-200">
              カウントアップ式ゲート・左右防衛・ジャスト回避・自動シナジー・ボス攻略の詳細解説
            </p>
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

        <div className="flex flex-col gap-2.5 border-b border-sky-400/20 bg-slate-900/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  gameEngine.audio.playClick();
                  setCategory(cat);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  category === cat
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="キーワード検索..."
              className="w-full rounded-lg border border-sky-400/30 bg-slate-950 py-1.5 pr-3 pl-8 text-xs text-white outline-none focus:border-sky-300 sm:w-48"
            />
          </div>
        </div>

        <div className="scroll-area flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
          {filtered.map((entry) => (
            <div
              key={entry.number}
              className="rounded-lg border border-sky-400/20 bg-slate-900/75 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                    {entry.number}
                  </span>
                  <h3 className="text-sm font-black text-white">{entry.title}</h3>
                </div>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                  {entry.category}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-bold text-sky-200">{entry.summary}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{entry.details}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
