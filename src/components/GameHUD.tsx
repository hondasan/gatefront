import { AlertTriangle, Flame, Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { gameEngine } from '../game/engine/GameEngine';
import { gameStore, useGameStore } from '../store/useGameStore';
import { CaptainAvatarIcon, EquipmentIcon } from './EquipmentIcons';

export function GameHUD() {
  const hud = useGameStore((s) => s.hud);
  const save = useGameStore((s) => s.save);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const supportReady = hud.supportCharge >= 100 && hud.supportCooldownRemaining <= 0;
  const primaryLevel =
    hud.equippedSummary.find((e) => e.id === hud.primaryWeaponId)?.level ?? 1;

  // 単一コールアウト枠の優先度決定：危険回避 > レーン危機 > ボス・進化・FEVER > 途中遭遇・レーン警戒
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
        <div className="pointer-events-none fixed inset-0 z-0 animate-pulse border-4 border-amber-400/75 shadow-[inset_0_0_55px_rgba(250,204,21,0.45)]" />
      )}
      {/* 上段エリア: モバイルは2段（上段左右: HP/スコア、下段中央: ステージ/ボス）、PC(md以上)は1行3列 */}
      <div className="grid grid-cols-2 items-start gap-1.5 md:flex md:items-start md:justify-between md:gap-2">
        {/* 左上: SD隊長SVGアイコン＋HP・兵士数・装甲7マス・コンボ */}
        <div className="order-1 flex flex-col gap-1">
          <div className="hud-panel hud-cut-tr flex items-center gap-2 px-2 py-1.5 sm:min-w-[235px] sm:px-2.5 sm:py-2">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-400/70 bg-gradient-to-b from-slate-800 to-slate-950 shadow sm:h-11 sm:w-11">
              <CaptainAvatarIcon className="h-8 w-8 sm:h-10 sm:w-10" />
              {hud.captainEvolutionTier > 0 && (
                <span className="absolute -top-1.5 -left-1.5 rounded border border-amber-200/90 bg-gradient-to-r from-red-600 to-amber-400 px-1 text-[8px] font-black leading-tight text-white shadow">
                  {hud.captainEvolutionTier === 1
                    ? '大将'
                    : hud.captainEvolutionTier === 2
                      ? '鬼将軍'
                      : '天下人'}
                </span>
              )}
              {hud.soldiersCount > 0 && (
                <span className="absolute -bottom-1 -right-1 rounded border border-amber-300/80 bg-slate-950 px-1 text-[9px] font-black leading-tight text-amber-300 shadow">
                  ×{hud.soldiersCount}
                </span>
              )}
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
              <div className="mt-0.5 flex items-center justify-between gap-1 truncate text-[10px] font-bold text-amber-100 sm:mt-1 sm:text-[11px]">
                <span className="truncate">
                  {hud.soldiersCount === 0
                    ? '単騎出陣'
                    : `足軽 ${hud.soldiersCount}人 · ${hud.bulletsPerShot}発`}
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
                  大妖怪 ×{hud.bossKills}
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
                  左陣 {hud.leftPressure}/10
                </span>
                <span className="shrink-0 whitespace-nowrap border-b-2 border-amber-400 px-1.5 pb-0.5 text-amber-100">
                  討伐 {hud.waveKills}/{hud.waveTarget}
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
                  右陣 {hud.rightPressure}/10
                </span>
              </div>
            </div>
          )}

          {/* 無双ゲージ */}
          <div className="hud-panel flex w-56 items-center gap-2 rounded-full px-3 py-0.5 sm:w-64">
            <span
              className={`shrink-0 text-[9px] font-black tracking-wider sm:text-[10px] ${
                hud.feverActive ? 'animate-pulse text-amber-300' : 'text-cyan-300'
              }`}
            >
              {hud.feverActive ? '無双乱舞!!' : '無双'}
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

          {hud.activeMutator && (
            <div
              className="hud-panel flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[9px] font-black shadow sm:text-[10px]"
              style={{ borderColor: hud.activeMutator.accentColor }}
            >
              <span style={{ color: hud.activeMutator.accentColor }}>
                陣形: {hud.activeMutator.name}
              </span>
              <span className="text-slate-200">({hud.activeMutator.shortEffect})</span>
            </div>
          )}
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
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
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
              onClick={(e) => {
                e.currentTarget.blur();
                gameEngine.pauseGame();
              }}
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

      {/* 中央エリア: 鳥居プレビュー */}
      <div className="my-auto flex flex-col items-center">
        {hud.gatePreview && (
          <div
            className={`flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-[11px] font-black shadow ${
              hud.gatePreview.positive
                ? 'border-amber-300/70 bg-slate-950/80 text-amber-200'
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

      {/* 下段エリア */}
      <div className="flex flex-col gap-1.5">
        {/* 画面下部中央：鳥居通過 Before → After 成長ログ（1.5秒大きく表示） */}
        {hud.gateGrowthLog && (
          <div
            key={hud.gateGrowthLog.id}
            className={`mx-auto rounded-lg border-2 px-5 py-1.5 text-center shadow-[0_6px_24px_rgba(0,0,0,0.75)] ${
              hud.gateGrowthLog.positive
                ? 'border-amber-400 bg-slate-950/90 text-amber-200'
                : 'border-rose-500 bg-rose-950/90 text-rose-200'
            }`}
          >
            <span className="whitespace-nowrap text-base font-black tracking-wide sm:text-lg">
              {hud.gateGrowthLog.text}
            </span>
          </div>
        )}

        {/* 単一コールアウトバナー（最大1枠・アイコン＋短縮テキスト） */}
        {activeCallout && (
          <div
            className={`mx-auto flex items-center gap-2 border-x-4 px-4 py-1 text-center shadow-lg ${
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
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300 sm:h-4 sm:w-4" />
            ) : activeCallout.tone === 'overdrive' ? (
              <Zap className="h-3.5 w-3.5 shrink-0 text-cyan-300 sm:h-4 sm:w-4" />
            ) : (
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-300 sm:h-4 sm:w-4" />
            )}
            <span className="whitespace-nowrap text-xs font-black tracking-wide sm:text-sm">
              {activeCallout.text}
            </span>
          </div>
        )}

        <div className="flex items-end justify-between gap-2">
          {/* 左下: コンパクトSVG装備アイコンカード＋連携タグ */}
          <div className="flex max-w-[70%] flex-col gap-1">
            {hud.activeSynergies.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {hud.activeSynergies.slice(0, 3).map((syn) => (
                  <span
                    key={syn.id}
                    className="rounded border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black text-amber-200"
                  >
                    {syn.name}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-end gap-1.5">
              {/* 主武器サイバーアイコンカード */}
              <div
                title={`${hud.primaryWeaponName} Lv.${primaryLevel} (×${hud.bulletsPerShot} ${hud.bulletSummary})`}
                className="hud-panel relative flex h-12 w-14 flex-col items-center justify-center rounded border-t-2 border-t-amber-400 p-1 sm:h-14 sm:w-16"
              >
                <EquipmentIcon
                  equipmentId={hud.primaryWeaponId}
                  category="primary"
                  className="h-7 w-7 sm:h-8 sm:w-8"
                />
                <span className="max-w-full truncate text-[8px] font-bold leading-none text-slate-300">
                  {hud.primaryWeaponName.slice(0, 6)}
                </span>
                <span className="absolute top-0.5 right-1 font-mono text-[8px] font-black text-sky-300">
                  Lv.{primaryLevel}
                </span>
                <span className="absolute top-0.5 left-1 font-mono text-[9px] font-black text-amber-300">
                  ×{hud.bulletsPerShot}
                </span>
              </div>

              {/* その他所持装備アイコンカード（最大5枠） */}
              {hud.equippedSummary
                .filter((e) => e.id !== hud.primaryWeaponId)
                .slice(0, 5)
                .map((eq) => (
                  <div
                    key={eq.id}
                    title={`${eq.name} Lv.${eq.level}`}
                    className="hud-panel relative flex h-11 w-11 items-center justify-center rounded border border-sky-400/35 p-1 sm:h-12 sm:w-12"
                  >
                    <EquipmentIcon
                      equipmentId={eq.id}
                      category={eq.category}
                      className="h-7 w-7 sm:h-8 sm:w-8"
                    />
                    <span className="absolute right-0.5 bottom-0 rounded bg-slate-950/90 px-1 font-mono text-[8px] font-black text-amber-300">
                      Lv.{eq.level}
                    </span>
                  </div>
                ))}

              {hud.rogueSkills.map((sk) => (
                <div
                  key={sk.id}
                  title={`${sk.name} Lv.${sk.level}`}
                  className="hud-panel relative flex h-11 w-14 flex-col items-center justify-center rounded border px-1 sm:h-12 sm:w-16"
                  style={{ borderColor: sk.accentColor }}
                >
                  <Zap className="h-4 w-4 sm:h-4.5 sm:w-4.5" style={{ color: sk.accentColor }} />
                  <span className="mt-0.5 max-w-full truncate text-[8px] font-black text-white">
                    {sk.name.slice(0, 5)}
                  </span>
                  <span
                    className="absolute top-0.5 right-0.5 font-mono text-[8px] font-black"
                    style={{ color: sk.accentColor }}
                  >
                    Lv.{sk.level}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 右下: 円形火力支援ボタン（100%で黄金発光） */}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              gameEngine.triggerManualSupport();
            }}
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
            <Flame
              className={`h-5 w-5 ${supportReady ? 'text-slate-950' : 'text-amber-300'}`}
            />
            <span className="mt-0.5 text-xs font-black">
              {hud.supportCooldownRemaining > 0
                ? `${Math.ceil(hud.supportCooldownRemaining)}s`
                : supportReady
                  ? '発動可能'
                  : `${hud.supportCharge}%`}
            </span>
            <span
              className={`text-[9px] font-black ${
                supportReady ? 'text-slate-950' : 'text-amber-200'
              }`}
            >
              {supportReady ? '[Space] 必殺' : '千本火矢'}
            </span>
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
