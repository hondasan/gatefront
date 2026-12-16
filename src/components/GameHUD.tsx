import { Pause, Plane, Shield, Volume2, VolumeX } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';

export function GameHUD() {
  const hud = useGameStore((s) => s.hud);
  const save = useGameStore((s) => s.save);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const supportReady = hud.supportCharge >= 100 && hud.supportCooldownRemaining <= 0;

  const toggleMute = () => {
    gameStore.updateSettings({ muted: !save.profile.settings.muted });
    gameEngine.syncAudioSettings();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
      {hud.screenFlash && hud.screenFlash.intensity > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-75"
          style={{
            opacity: hud.screenFlash.intensity,
            background:
              hud.screenFlash.tone === 'damage'
                ? 'radial-gradient(circle, transparent 48%, rgba(239,68,68,0.62) 100%)'
                : hud.screenFlash.tone === 'cyan'
                  ? 'radial-gradient(circle, transparent 42%, rgba(56,189,248,0.52) 100%)'
                  : 'radial-gradient(circle, transparent 42%, rgba(250,204,21,0.55) 100%)',
          }}
        />
      )}
      {hud.feverActive && (
        <>
          <div className="pointer-events-none fixed inset-0 z-0 animate-pulse border-4 border-amber-400/75 shadow-[inset_0_0_55px_rgba(250,204,21,0.45)]" />
          <div className="pointer-events-none fixed left-1/2 top-20 z-20 -translate-x-1/2 animate-bounce whitespace-nowrap rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-4 py-0.5 text-xs font-black tracking-wider text-slate-950 shadow-[0_0_24px_rgba(250,204,21,0.9)] sm:top-24 sm:text-sm">
            FEVER TIME!! {hud.feverRemaining.toFixed(1)}s · スコア2倍
          </div>
        </>
      )}
      {/* 上段エリア: モバイルは2段（上段左右: HP/スコア、下段中央: ステージ/ボス）、PC(md以上)は1行3列 */}
      <div className="grid grid-cols-2 items-start gap-1.5 md:flex md:items-start md:justify-between md:gap-2">
        {/* 左上: HP・部隊・装甲7マス・階級進捗・コンボ */}
        <div className="order-1 flex flex-col gap-1">
          <div className="hud-panel hud-cut-tr flex items-center gap-2 px-2 py-1.5 sm:min-w-[235px] sm:px-2.5 sm:py-2">
            <div className="flex h-8 min-w-[2rem] shrink-0 items-center justify-center rounded-md border border-sky-400/60 bg-gradient-to-b from-blue-600 to-slate-900 px-1.5 text-xs font-black text-amber-300 shadow sm:h-10 sm:min-w-[2.5rem] sm:text-sm">
              {hud.soldiersCount > 0 ? hud.soldiersCount : 'YOU'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="relative h-3.5 w-full overflow-hidden rounded-sm border border-emerald-400/50 bg-slate-950/90 sm:h-4">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-150"
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white drop-shadow sm:text-[11px]">
                  {hud.hp} / {hud.maxHp}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1 truncate text-[10px] font-bold text-sky-100 sm:mt-1 sm:text-[11px]">
                <span className="truncate">
                  {hud.soldiersCount === 0
                    ? 'ソロ作戦'
                    : `兵士 ${hud.soldiersCount} · ${hud.bulletsPerShot}発`}
                </span>
                <span className="shrink-0 text-amber-300">
                  {hud.soldierRankName}
                </span>
              </div>
            </div>
          </div>

          {/* 装甲スロット (最大7マス) */}
          <div className="flex items-center gap-1 pl-0.5">
            <Shield className="h-3.5 w-3.5 text-sky-300 sm:h-4 sm:w-4" />
            <div className="flex gap-0.5 sm:gap-1">
              {Array.from({ length: hud.maxArmor }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2 w-3 skew-x-[-18deg] border sm:h-2.5 sm:w-4 ${
                    idx < hud.armor
                      ? 'border-sky-200 bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]'
                      : 'border-slate-600 bg-slate-900/70'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* コンボ表示 */}
          {hud.combo > 0 && (
            <div className="mt-0.5 flex flex-col pl-0.5 sm:mt-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black leading-none text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-3xl">
                  {hud.combo}
                </span>
                <span className="text-[10px] font-black tracking-wider text-white drop-shadow sm:text-xs">
                  COMBO
                </span>
                <span className="hud-cut-both bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950 sm:px-2 sm:text-xs">
                  ×{hud.comboMultiplier.toFixed(2)}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-900/80 sm:w-32">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, hud.comboTimerRatio * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 中央上: 通常時進行＆両路圧力 ／ ボス戦時10セグメントHPバー ＋ FEVERゲージ */}
        <div className="order-3 col-span-2 flex flex-col items-center gap-1 md:order-2 md:col-span-1">
          {hud.bossHud ? (
            <div className="hud-panel hud-cut-center flex w-full max-w-[340px] flex-col items-center px-4 py-1.5 sm:min-w-[260px] sm:px-5 sm:py-2">
              <div className="flex w-full items-center justify-between gap-2 text-[11px] font-black sm:text-xs">
                <span className="text-rose-300">{hud.bossHud.name}</span>
                <span className="text-amber-300">
                  残コア {hud.bossHud.shieldsRemaining}
                </span>
                <span className="text-white">{Math.ceil(hud.bossHud.hpRatio * 100)}%</span>
              </div>
              <div className="mt-1 grid w-full grid-cols-10 gap-0.5 sm:mt-1.5">
                {Array.from({ length: 10 }).map((_, idx) => {
                  const segStart = idx * 0.1;
                  const filled = Math.max(0, Math.min(1, (hud.bossHud!.hpRatio - segStart) / 0.1));
                  return (
                    <div key={idx} className="h-2 overflow-hidden bg-slate-900/90 sm:h-2.5">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 to-amber-400"
                        style={{ width: `${filled * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              {hud.bossHud.parts && hud.bossHud.parts.length > 0 && (
                <div className="mt-1 grid w-full grid-cols-2 gap-1.5">
                  {hud.bossHud.parts.map((part) => (
                    <div key={part.side} className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[9px] font-bold">
                        <span className="truncate text-slate-200">{part.name}</span>
                        <span className={part.destroyed ? 'text-rose-400' : 'text-amber-300'}>
                          {part.destroyed ? '破壊' : `${Math.ceil(part.hpRatio * 100)}%`}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-900/90">
                        <div
                          className={`h-full transition-all duration-100 ${
                            part.destroyed ? 'bg-rose-700/50' : 'bg-orange-400'
                          }`}
                          style={{ width: `${part.destroyed ? 0 : Math.max(0, Math.min(100, part.hpRatio * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {hud.bossHud.guideText && (
                <div className="mt-1 text-center text-[10px] font-bold text-amber-200">
                  {hud.bossHud.guideText}
                </div>
              )}
            </div>
          ) : (
            <div className="hud-panel hud-cut-center flex w-full max-w-[440px] flex-col items-center px-4 py-1 sm:min-w-[330px] sm:px-5 sm:py-1.5">
              <div className="flex items-center gap-2.5 text-xs font-black sm:gap-3 sm:text-sm">
                <span className="shrink-0 whitespace-nowrap text-sky-300">{hud.distance} m</span>
                <span className="hidden shrink-0 whitespace-nowrap text-white md:inline">
                  {hud.stageName}
                </span>
                <span className="shrink-0 whitespace-nowrap text-amber-300">
                  ボス ×{hud.bossKills}
                </span>
              </div>
              <div className="mt-0.5 flex w-full items-center justify-between gap-2 text-[10px] font-bold sm:mt-1 sm:text-[11px]">
                <span
                  className={`shrink-0 whitespace-nowrap ${
                    hud.leftCrisisRemaining !== null || hud.leftMisstepRemaining !== null
                      ? 'animate-pulse rounded bg-rose-500/30 px-1 text-rose-300'
                      : hud.leftPressure >= 6
                        ? 'rounded bg-orange-500/30 px-1 text-orange-300'
                        : 'text-slate-300'
                  }`}
                >
                  左 {hud.leftPressure}/10
                </span>
                <span className="shrink-0 whitespace-nowrap border-b-2 border-sky-400 px-1.5 pb-0.5 text-sky-100">
                  撃破 {hud.waveKills}/{hud.waveTarget}
                </span>
                <span
                  className={`shrink-0 whitespace-nowrap ${
                    hud.rightCrisisRemaining !== null || hud.rightMisstepRemaining !== null
                      ? 'animate-pulse rounded bg-rose-500/30 px-1 text-rose-300'
                      : hud.rightPressure >= 6
                        ? 'rounded bg-orange-500/30 px-1 text-orange-300'
                        : 'text-slate-300'
                  }`}
                >
                  右 {hud.rightPressure}/10
                </span>
              </div>
            </div>
          )}

          {/* ネオン FEVER ゲージ */}
          <div className="hud-panel flex w-56 items-center gap-2 rounded-full px-3 py-0.5 sm:w-64">
            <span
              className={`shrink-0 text-[9px] font-black tracking-wider sm:text-[10px] ${
                hud.feverActive ? 'animate-pulse text-amber-300' : 'text-cyan-300'
              }`}
            >
              {hud.feverActive ? 'FEVER!!' : 'FEVER'}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900/90">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.feverActive
                    ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400'
                    : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300'
                }`}
                style={{
                  width: `${
                    hud.feverActive
                      ? Math.max(0, Math.min(100, (hud.feverRemaining / 8) * 100))
                      : Math.max(0, Math.min(100, hud.feverGauge))
                  }%`,
                }}
              />
            </div>
            <span className="w-8 shrink-0 text-right font-mono text-[9px] font-black text-amber-200 sm:text-[10px]">
              {hud.feverActive ? `${hud.feverRemaining.toFixed(1)}s` : `${hud.feverGauge}%`}
            </span>
          </div>
        </div>

        {/* 右上: スコア・音量・一時停止・威力/射速/射程・フローティングトースト */}
        <div className="order-2 flex flex-col items-end gap-1 md:order-3">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <div className="hud-panel hud-cut-tl px-2.5 py-1 text-right sm:px-3 sm:py-1.5">
              <span className="font-mono text-sm font-black text-white sm:text-lg">
                {hud.score.toLocaleString()}
              </span>
              <span className="ml-1 text-[10px] font-black text-amber-300 sm:text-xs">PTS</span>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className="pointer-events-auto hud-panel rounded-lg p-1.5 text-sky-100 hover:border-sky-300 sm:p-2"
              aria-label="音量"
            >
              {save.profile.settings.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400 sm:h-4 sm:w-4" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-sky-300 sm:h-4 sm:w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => gameEngine.pauseGame()}
              className="pointer-events-auto hud-panel rounded-lg p-1.5 text-sky-100 hover:border-sky-300 sm:p-2"
              aria-label="一時停止"
            >
              <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
          <div className="hud-panel px-2 py-0.5 text-[9px] font-bold text-sky-100 sm:px-2.5 sm:text-[11px]">
            攻撃 {hud.damagePct}% · 連射 {hud.fireRatePct}% · 射程 {hud.rangeValue}
          </div>
          {hud.statToasts.length > 0 && (
            <div className="flex flex-col items-end gap-1 pt-0.5">
              {hud.statToasts.map((toast) => (
                <div
                  key={toast.id}
                  className={`rounded px-2 py-0.5 text-[10px] font-black shadow sm:text-xs ${
                    toast.tone === 'mint'
                      ? 'border border-emerald-400/50 bg-emerald-950/85 text-emerald-300'
                      : toast.tone === 'gold'
                        ? 'border border-amber-400/50 bg-amber-950/85 text-amber-300'
                        : 'border border-rose-400/50 bg-rose-950/85 text-rose-300'
                  }`}
                >
                  {toast.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 中央通知・危機警告・途中遭遇（優先度制御で最大1件表示） */}
      <div className="my-auto flex flex-col items-center gap-1.5">
        {hud.leftCrisisRemaining !== null || hud.rightCrisisRemaining !== null ? (
          <div className="rounded border border-rose-400 bg-rose-950/90 px-4 py-1.5 text-center text-xs font-black text-rose-200 shadow-lg">
            {hud.leftCrisisRemaining !== null &&
              `左レーン危機! 残り ${hud.leftCrisisRemaining.toFixed(1)}秒 (左滞在1秒 / 3体撃破で危機解除)`}
            {hud.rightCrisisRemaining !== null &&
              `右レーン危機! 残り ${hud.rightCrisisRemaining.toFixed(1)}秒 (右滞在1秒 / 3体撃破で危機解除)`}
          </div>
        ) : hud.activeEncounterText ? (
          <div className="rounded border border-amber-300 bg-slate-950/85 px-4 py-1 text-xs font-black text-amber-300">
            {hud.activeEncounterText}
          </div>
        ) : null}
      </div>

      {/* 下段エリア */}
      <div className="flex flex-col gap-1.5">
        {/* ゲート獲得プレビュー帯 */}
        {hud.gatePreview && (
          <div
            className={`mx-auto flex items-center gap-2 rounded border px-3 py-1 text-xs font-black shadow-lg ${
              hud.gatePreview.positive
                ? 'border-sky-300/70 bg-slate-950/85 text-sky-200'
                : 'border-rose-400/70 bg-rose-950/85 text-rose-200'
            }`}
          >
            <span className="text-slate-300">{hud.gatePreview.label}</span>
            <span>{hud.gatePreview.before}</span>
            <span className="text-amber-300">→</span>
            <span className={hud.gatePreview.positive ? 'text-emerald-300' : 'text-rose-300'}>
              {hud.gatePreview.after}
            </span>
          </div>
        )}

        {/* 中央下バナー（centerAlert 優先、なければレーン警告） */}
        {hud.centerAlert ? (
          <div
            className={`mx-auto flex items-center gap-3 border-x-4 px-5 py-1.5 text-center shadow-lg ${
              hud.centerAlert.tone === 'warning'
                ? 'border-rose-400 bg-rose-950/90'
                : 'border-amber-400 bg-slate-950/85'
            }`}
          >
            <div>
              <div
                className={`text-xs font-black tracking-wide sm:text-sm ${
                  hud.centerAlert.tone === 'warning'
                    ? 'text-rose-200'
                    : hud.centerAlert.tone === 'overdrive'
                      ? 'text-cyan-300'
                      : hud.centerAlert.tone === 'gold'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                }`}
              >
                {hud.centerAlert.text}
              </div>
              {hud.centerAlert.subText && (
                <div className="text-[10px] font-bold text-slate-200">
                  {hud.centerAlert.subText}
                </div>
              )}
            </div>
          </div>
        ) : hud.laneWarningText &&
          hud.leftCrisisRemaining === null &&
          hud.rightCrisisRemaining === null ? (
          <div className="mx-auto rounded border border-orange-400/60 bg-orange-950/85 px-3.5 py-1 text-[11px] font-black text-orange-200">
            {hud.laneWarningText}
          </div>
        ) : null}

        <div className="flex items-end justify-between gap-2">
          {/* 左下: 所持装備・ミニカード・連携タグ */}
          <div className="flex max-w-[68%] flex-col gap-1">
            {hud.activeSynergies.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {hud.activeSynergies.map((syn) => (
                  <span
                    key={syn.id}
                    className="rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-200"
                  >
                    連携:{syn.name}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-end gap-1.5">
              <div className="hud-panel border-t-2 border-t-amber-400 px-2.5 py-1.5 sm:px-3">
                <div className="text-xs font-black text-white">{hud.primaryWeaponName}</div>
                <div className="text-[10px] font-bold text-amber-300 sm:text-[11px]">
                  ×{hud.bulletsPerShot} {hud.bulletSummary}
                </div>
              </div>

              {hud.equippedSummary
                .filter((e) => e.id !== hud.primaryWeaponId)
                .slice(0, 4)
                .map((eq) => (
                  <div
                    key={eq.id}
                    className="hud-panel rounded px-2 py-1 text-[10px] font-bold text-sky-200"
                  >
                    <div>{eq.name}</div>
                    <div className="text-[9px] text-amber-300">Lv.{eq.level}</div>
                  </div>
                ))}
            </div>
          </div>

          {/* 右下: 円形火力支援ボタン（100%で黄金発光） */}
          <button
            type="button"
            onClick={() => gameEngine.triggerManualSupport()}
            disabled={!supportReady}
            className={`pointer-events-auto relative flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-4 transition sm:h-24 sm:w-24 ${
              supportReady
                ? 'animate-pulse border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_28px_rgba(250,204,21,0.9)] hover:scale-105 active:scale-95'
                : 'border-slate-700 bg-slate-950/90 text-white opacity-90'
            }`}
          >
            <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="rgba(148,163,184,0.25)"
                strokeWidth="6"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke={supportReady ? '#ffffff' : '#f59e0b'}
                strokeWidth="6"
                strokeDasharray={`${Math.round((hud.supportCharge / 100) * 282.7)} 283`}
                strokeLinecap="round"
              />
            </svg>
            <Plane
              className={`h-5 w-5 ${supportReady ? 'text-slate-950' : 'text-white'}`}
            />
            <span className="mt-0.5 text-xs font-black">
              {hud.supportCooldownRemaining > 0
                ? `${Math.ceil(hud.supportCooldownRemaining)}s`
                : supportReady
                  ? 'READY'
                  : `${hud.supportCharge}%`}
            </span>
            <span
              className={`text-[9px] font-black ${
                supportReady ? 'text-slate-950' : 'text-sky-200'
              }`}
            >
              {supportReady ? '[Space] 空爆' : '空爆支援'}
            </span>
          </button>
        </div>

        {/* PC操作ガイドバー */}
        {save.profile.settings.showKeyGuide && (
          <div className="mx-auto hidden rounded bg-slate-950/60 px-3 py-0.5 text-[11px] font-medium text-slate-300 md:block">
            [A / D] or [← / →] 移動 · [Space] 空爆支援 · [Esc] 一時停止
          </div>
        )}
      </div>
    </div>
  );
}
