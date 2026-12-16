import { RefreshCw, Sparkles } from 'lucide-react';
import { getCardRerollCost } from '../game/data/cards';
import { gameEngine } from '../game/engine/GameEngine';
import { useGameStore } from '../store/useGameStore';

export function ChestChoiceModal() {
  const choices = useGameStore((s) => s.chestChoices);
  const rerollsUsed = useGameStore((s) => s.chestRerollsUsed);
  const points = useGameStore((s) => s.save.profile.points);

  const rerollCost = getCardRerollCost(rerollsUsed);
  const canReroll = points >= rerollCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="hud-panel relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-t-2 border-t-amber-400 p-4 sm:p-6">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="mb-4 flex flex-col justify-between gap-2 border-b border-amber-400/30 pb-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-black text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>ボス撃破報酬 · 自動セーブ完了</span>
            </div>
            <h2 className="mt-0.5 text-xl font-black text-white">
              強化カードを1枚選択してください
            </h2>
          </div>

          <button
            type="button"
            disabled={!canReroll}
            onClick={() => gameEngine.rerollChestCards()}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-black transition ${
              canReroll
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'cursor-not-allowed border-slate-700 bg-slate-900 text-slate-500'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>
              引き直し (★{rerollCost} / 所持 ★{points})
            </span>
          </button>
        </div>

        <div className="scroll-area grid gap-3 overflow-y-auto sm:grid-cols-3">
          {choices.map((card, index) => (
            <button
              key={card.id}
              type="button"
              onClick={() => gameEngine.selectChestCard(card.id)}
              className="group flex flex-col justify-between rounded-xl border-2 border-sky-400/35 bg-slate-900/90 p-4 text-left transition hover:-translate-y-1 hover:border-amber-300 hover:bg-slate-800/95"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="rounded px-2 py-0.5 text-[10px] font-black text-slate-950"
                    style={{ backgroundColor: card.accentColor }}
                  >
                    {card.subtitle}
                  </span>
                  <span className="rounded border border-slate-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                    [{index + 1}]
                  </span>
                </div>
                <h3 className="mt-3 text-base font-black text-white group-hover:text-amber-300">
                  {card.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {card.description}
                </p>
              </div>

              <div className="mt-4 rounded-lg bg-sky-500/15 py-1.5 text-center text-xs font-black text-sky-300 group-hover:bg-amber-400 group-hover:text-slate-950">
                このカードを選択
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
