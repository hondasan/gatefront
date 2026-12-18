import { AlertTriangle, Flame, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import {
  CaptainAvatarIcon,
  EquipmentIcon,
  KobanIcon,
  RelicIcon,
  SengokuWeaponIcon,
} from './EquipmentIcons';

export function GameHUD() {
  const hud = useGameStore((s) => s.hud);
  const save = useGameStore((s) => s.save);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const supportReady = hud.supportCharge >= 100 && hud.supportCooldownRemaining <= 0;

  // 単一コールアウト枠の優先度決定：危険回避 > レーン危機 > ボス・進化・無双 > 途中遭遇・レーン警戒
  const activeCallout: {
    text: string;
    tone: 'warning' | 'overdrive' | 'gold' | 'safe' | 'info';
  } | null = (() => {
    if (hud.centerAlert && hud.centerAlert.tone === 'warning') {
      return { text: hud.centerAlert.text, tone: 'warning' };
    }
    if (hud.leftCrisisRemaining !== null) {
      return {
        text: `← 左陣危機 ${hud.leftCrisisRemaining.toFixed(1)}s`,
        tone: 'warning',
      };
    }
    if (hud.rightCrisisRemaining !== null) {
      return {
        text: `右陣危機 ${hud.rightCrisisRemaining.toFixed(1)}s →`,
        tone: 'warning',
      };
    }
    if (hud.centerAlert) {
      return { text: hud.centerAlert.text, tone: hud.centerAlert.tone };
    }
    if (hud.activeEncounterText) {
      return { text: hud.activeEncounterText, tone: 'gold' };
    }
    if (hud.laneWarningText) {
      return { text: hud.laneWarningText, tone: 'warning' };
    }
    return null;
  })();

  const toggleMute = () => {
    gameStore.updateSettings({ muted: !save.profile.settings.muted });
    gameEngine.syncAudioSettings();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3.5">
      {hud.screenFlash && hud.screenFlash.intensity > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-100"
          style={{
            opacity: hud.screenFlash.intensity * 0.35,
            background:
              hud.screenFlash.tone === 'damage'
                ? 'radial-gradient(circle, transparent 58%, rgba(239,68,68,0.45) 100%)'
                : hud.screenFlash.tone === 'cyan'
                  ? 'radial-gradient(circle, transparent 56%, rgba(56,189,248,0.36) 100%)'
                  : 'radial-gradient(circle, transparent 56%, rgba(250,204,21,0.38) 100%)',
          }}
        />
      )}
      {hud.feverActive && (
        <div className="pointer-events-none fixed inset-0 z-0 border-4 border-amber-400/60 shadow-[inset_0_0_38px_rgba(250,204,21,0.28)]" />
      )}

      {/* ==================== 上部HUD (画面上端 15% 以内のスリム2段構成) ==================== */}
      <div className="flex flex-col gap-1">
        {/* 1段目: 左（将軍＋HP＋装甲＋足軽） / 右（小判＋スコア＋音量＋一時停止） */}
        <div className="flex items-start justify-between gap-1.5">
          {/* 左上 */}
          <div className="hud-panel hud-cut-tr flex min-w-[172px] items-center gap-1.5 px-2 py-1 sm:min-w-[232px] sm:gap-2 sm:px-2.5 sm:py-1.5">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-amber-400/70 bg-gradient-to-b from-slate-800 to-slate-950 shadow sm:h-10 sm:w-10">
              <CaptainAvatarIcon className="h-7 w-7 sm:h-9 sm:w-9" />
              {hud.captainEvolutionTier > 0 && (
                <span className="absolute -top-1 -left-1 rounded border border-amber-200/90 bg-gradient-to-r from-red-600 to-amber-500 px-1 text-[7px] font-black leading-tight text-white shadow">
                  {hud.captainTitle ?? `段${hud.captainEvolutionTier}`}
                </span>
              )}
              {hud.soldiersCount > 0 && (
                <span className="absolute -right-1 -bottom-1 rounded border border-amber-300/80 bg-slate-950 px-1 text-[8px] font-black leading-tight text-amber-300 shadow">
                  ×{hud.soldiersCount}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="relative h-3 w-full overflow-hidden rounded-sm border border-emerald-400/50 bg-slate-950/90 sm:h-3.5">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-green-400 transition-all duration-150"
                  style={{ width: `${hpPct}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black text-white drop-shadow sm:text-[10px]">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>

              <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px] font-bold text-amber-100 sm:text-[10px]">
                <span className="whitespace-nowrap">
                  {hud.soldiersCount === 0 ? '単騎出陣' : `足軽 ${hud.soldiersCount}人`}
                </span>
                <div className="flex items-center gap-0.5">
                  <Shield className="h-2.5 w-2.5 text-sky-300" />
                  {Array.from({ length: hud.maxArmor }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${
                        idx < hud.armor
                          ? 'bg-sky-400 shadow-[0_0_5px_rgba(56,189,248,0.85)]'
                          : 'bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 右上: 小判数・スコア・音量・一時停止 */}
          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-1">
              <div className="hud-panel flex items-center gap-1 rounded-md border border-amber-400/45 px-2 py-1 text-right">
                <KobanIcon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="font-mono text-xs font-black text-amber-300 sm:text-sm">
                  {hud.kobanRun.toLocaleString()}
                </span>
              </div>
              <div className="hud-panel hud-cut-tl px-2 py-1 text-right sm:px-2.5">
                <span className="font-mono text-xs font-black text-white sm:text-base">
                  {hud.score.toLocaleString()}
                </span>
                <span className="ml-0.5 text-[9px] font-black text-amber-300">点</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  toggleMute();
                }}
                className="pointer-events-auto hud-panel rounded-md p-1.5 text-sky-100 hover:border-sky-300"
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
                onClick={(e) => {
                  e.currentTarget.blur();
                  gameEngine.pauseGame();
                }}
                className="pointer-events-auto hud-panel rounded-md p-1.5 text-sky-100 hover:border-sky-300"
                aria-label="一時停止"
              >
                <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>
            {hud.activeContracts.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1">
                {hud.activeContracts.map((c) => (
                  <span
                    key={c.id}
                    className="rounded border border-purple-400/65 bg-purple-950/75 px-1.5 py-0.5 text-[9px] font-black text-purple-200"
                  >
                    {c.name}
                    {c.remainingSec !== null ? ` ${Math.ceil(c.remainingSec)}s` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 2段目: 極細半透明バー（奥の鳥居が透けて見える高さ24〜28px） */}
        {hud.bossHud ? (
          <div className="mx-auto flex w-full max-w-[360px] flex-col items-center rounded-md border border-rose-500/45 bg-slate-950/55 px-3 py-1 backdrop-blur-[2px]">
            <div className="flex w-full items-center justify-between gap-2 text-[10px] font-black">
              <span className="text-rose-300">{hud.bossHud.name}</span>
              <span className="text-amber-300">残核 {hud.bossHud.shieldsRemaining}</span>
              <span className="text-white">{Math.ceil(hud.bossHud.hpRatio * 100)}%</span>
            </div>
            <div className="mt-0.5 grid w-full grid-cols-10 gap-0.5">
              {Array.from({ length: 10 }).map((_, idx) => {
                const segStart = idx * 0.1;
                const filled = Math.max(0, Math.min(1, (hud.bossHud!.hpRatio - segStart) / 0.1));
                return (
                  <div key={idx} className="h-1.5 overflow-hidden bg-slate-900/90">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-400"
                      style={{ width: `${filled * 100}%` }}
                    />
                  </div>
                );
              })}
            </div>
            {hud.bossHud.guideText && (
              <div className="mt-0.5 text-center text-[9px] font-bold text-amber-200">
                {hud.bossHud.guideText}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto flex h-6 w-full max-w-[360px] items-center justify-between rounded-full border border-amber-400/30 bg-slate-950/45 px-3 text-[10px] font-black backdrop-blur-[2px] sm:h-7 sm:text-[11px]">
            <span
              className={`whitespace-nowrap ${
                hud.leftCrisisRemaining !== null || hud.leftMisstepRemaining !== null
                  ? 'animate-pulse text-rose-300'
                  : hud.leftPressure >= 6
                    ? 'text-orange-300'
                    : 'text-slate-200'
              }`}
            >
              左陣 {hud.leftPressure}/10
            </span>
            <span className="whitespace-nowrap text-amber-200">
              {hud.distance}m ({hud.waveKills}/{hud.waveTarget})
            </span>
            <span
              className={`whitespace-nowrap ${
                hud.rightCrisisRemaining !== null || hud.rightMisstepRemaining !== null
                  ? 'animate-pulse text-rose-300'
                  : hud.rightPressure >= 6
                    ? 'text-orange-300'
                    : 'text-slate-200'
              }`}
            >
              右陣 {hud.rightPressure}/10
            </span>
          </div>
        )}
      </div>

      {/* ==================== 画面左端: COMBO ＆ 無双ゲージ（中央の橋に被らない位置） ==================== */}
      <div className="pointer-events-none fixed top-[16.5%] left-1.5 z-10 flex flex-col gap-1.5 sm:left-3">
        {hud.combo > 0 && (
          <div className="rounded-md border border-amber-400/40 bg-slate-950/55 px-1.5 py-0.5 backdrop-blur-[2px]">
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-black leading-none text-amber-300 sm:text-2xl">
                {hud.combo}
              </span>
              <span className="text-[8px] font-black text-white">連撃</span>
            </div>
            <div className="mt-0.5 h-1 w-14 overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-orange-500"
                style={{ width: `${Math.max(0, Math.min(100, hud.comboTimerRatio * 100))}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex w-20 flex-col gap-0.5 rounded-md border border-cyan-400/35 bg-slate-950/55 px-1.5 py-1 backdrop-blur-[2px] sm:w-24">
          <div className="flex items-center justify-between text-[8px] font-black">
            <span className={hud.feverActive ? 'animate-pulse text-amber-300' : 'text-cyan-300'}>
              {hud.feverActive ? '無双乱舞' : '無双'}
            </span>
            <span className="font-mono text-amber-200">
              {hud.feverActive ? `${hud.feverRemaining.toFixed(1)}s` : `${hud.feverGauge}%`}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className={`h-full transition-all duration-100 ${
                hud.feverActive
                  ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400'
                  : 'bg-gradient-to-r from-cyan-400 to-amber-300'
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
        </div>
      </div>

      {/* ==================== 中央: 2秒自動消去トースト & 鳥居プレビュー ==================== */}
      <div className="my-auto flex flex-col items-center gap-1.5">
        {hud.factionBannerToast && (
          <div
            key={hud.factionBannerToast.id}
            className="rounded-lg border bg-slate-950/85 px-4 py-1 text-center shadow-lg"
            style={{ borderColor: hud.factionBannerToast.accentColor }}
          >
            <div
              className="text-xs font-black tracking-wide sm:text-sm"
              style={{ color: hud.factionBannerToast.accentColor }}
            >
              {hud.factionBannerToast.title}
            </div>
            <div className="text-[10px] font-bold text-slate-200">
              {hud.factionBannerToast.subtitle}
            </div>
          </div>
        )}

        {hud.synergyToast && (
          <div
            key={hud.synergyToast.id}
            className="rounded-full border border-amber-400/75 bg-amber-950/85 px-3 py-0.5 text-[11px] font-black text-amber-200 shadow"
          >
            {hud.synergyToast.text}
          </div>
        )}

        {hud.gatePreview && (
          <div
            className={`flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-[10px] font-black shadow sm:text-[11px] ${
              hud.gatePreview.positive
                ? 'border-amber-300/70 bg-slate-950/75 text-amber-200'
                : 'border-rose-400/70 bg-rose-950/80 text-rose-200'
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
      </div>

      {/* ==================== 下部HUD (1行コンパクトアイコン列＋見切れゼロ必殺ボタン) ==================== */}
      <div className="flex flex-col gap-1">
        {hud.gateGrowthLog && (
          <div
            key={hud.gateGrowthLog.id}
            className={`mx-auto rounded-lg border-2 px-4 py-1 text-center shadow-[0_6px_24px_rgba(0,0,0,0.75)] ${
              hud.gateGrowthLog.positive
                ? 'border-amber-400 bg-slate-950/90 text-amber-200'
                : 'border-rose-500 bg-rose-950/90 text-rose-200'
            }`}
          >
            <span className="whitespace-nowrap text-sm font-black tracking-wide sm:text-base">
              {hud.gateGrowthLog.text}
            </span>
          </div>
        )}

        {activeCallout && (
          <div
            className={`mx-auto flex items-center gap-1.5 border-x-4 px-3 py-0.5 text-center shadow-lg ${
              activeCallout.tone === 'warning'
                ? 'border-rose-400 bg-rose-950/90 text-rose-100'
                : activeCallout.tone === 'overdrive'
                  ? 'border-cyan-400 bg-slate-950/85 text-cyan-300'
                  : activeCallout.tone === 'gold'
                    ? 'border-amber-400 bg-slate-950/85 text-amber-300'
                    : 'border-emerald-400 bg-slate-950/85 text-emerald-300'
            }`}
          >
            {activeCallout.tone === 'warning' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
            ) : activeCallout.tone === 'overdrive' ? (
              <Zap className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
            ) : (
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            )}
            <span className="whitespace-nowrap text-xs font-black tracking-wide">
              {activeCallout.text}
            </span>
          </div>
        )}

        <div className="flex items-end justify-between gap-2">
          {/* 左下: 画面下端1行のコンパクトアイコン列（高さ36〜40px・和風アイコン＋Lvのみ） */}
          <div className="flex max-w-[74%] items-center gap-1 overflow-x-auto pb-0.5">
            {hud.equippedWeapons.map((w) => (
              <div
                key={w.id}
                title={`${w.name} Lv.${w.level}${w.awakened ? ' (奥義開眼)' : ''}`}
                className={`hud-panel relative flex h-9 w-9 shrink-0 items-center justify-center rounded border sm:h-10 sm:w-10 ${
                  w.awakened
                    ? 'border-amber-300 bg-amber-950/60 shadow-[0_0_10px_rgba(250,204,21,0.75)]'
                    : 'border-amber-400/45 bg-slate-950/75'
                }`}
              >
                <SengokuWeaponIcon weaponId={w.id} className="h-6 w-6 sm:h-7 sm:w-7" />
                <span className="absolute right-0.5 bottom-0 rounded bg-slate-950/90 px-0.5 font-mono text-[8px] font-black leading-tight text-amber-300">
                  {w.awakened ? '極' : `Lv.${w.level}`}
                </span>
              </div>
            ))}

            {(hud.equippedRelics ?? []).map((r) => (
              <div
                key={r.id}
                title={`${r.name} Lv.${r.level}`}
                className="hud-panel relative flex h-9 w-9 shrink-0 items-center justify-center rounded border border-cyan-400/50 bg-slate-950/75 sm:h-10 sm:w-10"
              >
                <RelicIcon relicId={r.id} className="h-6 w-6 sm:h-7 sm:w-7" />
                <span className="absolute right-0.5 bottom-0 rounded bg-slate-950/90 px-0.5 font-mono text-[8px] font-black leading-tight text-cyan-300">
                  Lv.{r.level}
                </span>
              </div>
            ))}

            {hud.equippedSummary
              .filter((e) => e.category === 'summon')
              .slice(0, 3)
              .map((eq) => (
                <div
                  key={eq.id}
                  title={`${eq.name} Lv.${eq.level}`}
                  className="hud-panel relative flex h-9 w-9 shrink-0 items-center justify-center rounded border border-sky-400/45 bg-slate-950/75 sm:h-10 sm:w-10"
                >
                  <EquipmentIcon
                    equipmentId={eq.id}
                    category="summon"
                    className="h-6 w-6 sm:h-7 sm:w-7"
                  />
                  <span className="absolute right-0.5 bottom-0 rounded bg-slate-950/90 px-0.5 font-mono text-[8px] font-black leading-tight text-sky-300">
                    Lv.{eq.level}
                  </span>
                </div>
              ))}
          </div>

          {/* 右下: 円形千本火矢ボタン（モバイルでは [Space] 表記を完全非表示） */}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              gameEngine.triggerManualSupport();
            }}
            disabled={!supportReady}
            className={`pointer-events-auto relative flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 transition sm:h-20 sm:w-20 ${
              supportReady
                ? 'animate-pulse border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 shadow-[0_0_24px_rgba(250,204,21,0.9)] hover:scale-105 active:scale-95'
                : 'border-slate-700 bg-slate-950/85 text-white opacity-90'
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
            <Flame
              className={`h-4 w-4 sm:h-5 sm:w-5 ${supportReady ? 'text-slate-950' : 'text-amber-300'}`}
            />
            <span className="mt-0.5 text-[11px] font-black leading-none sm:text-xs">
              {hud.supportCooldownRemaining > 0
                ? `${Math.ceil(hud.supportCooldownRemaining)}s`
                : supportReady
                  ? '必殺!'
                  : `${hud.supportCharge}%`}
            </span>
            {supportReady && (
              <span className="hidden text-[9px] font-black text-slate-950 sm:inline">
                [Space]
              </span>
            )}
          </button>
        </div>

        {/* PC操作ガイドバー */}
        {save.profile.settings.showKeyGuide && (
          <div className="mx-auto hidden rounded bg-slate-950/60 px-3 py-0.5 text-[11px] font-medium text-slate-300 md:block">
            [A / D] or [← / →] 移動 · [Space] 千本火矢 · [Esc] 小休止
          </div>
        )}
      </div>
    </div>
  );
}
