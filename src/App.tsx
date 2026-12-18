import { useEffect, useRef } from 'react';
import { BaseUpgradeModal } from './components/BaseUpgradeModal';
import { BattleRecordModal } from './components/BattleRecordModal';
import { ChestChoiceModal } from './components/ChestChoiceModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EquipmentCodexModal } from './components/EquipmentCodexModal';
import { FieldGuideModal } from './components/FieldGuideModal';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { SenryobakoRouletteModal } from './components/SenryobakoRouletteModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import type { QualityPreset } from './game/data/types';
import { gameEngine } from './game/engine/GameEngine';
import { RendererBridge } from './game/render/RendererBridge';
import { gameStore, useGameStore } from './store/useGameStore';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<RendererBridge | null>(null);

  const screenMode = useGameStore((s) => s.hud.screenMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const rouletteSession = useGameStore((s) => s.rouletteSession);
  const quality = useGameStore((s) => s.save.profile.settings.quality);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const bridge = new RendererBridge(container, quality, (backend) => {
      gameStore.setRendererBackend(backend);
    });
    bridgeRef.current = bridge;
    gameEngine.setRenderer(bridge);

    const detachInput = gameEngine.input.attach(container);
    gameEngine.startLoop();

    const handleResize = () => {
      bridge.resize(gameStore.getSnapshot().save.profile.settings.quality);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      detachInput();
      gameEngine.stopLoop();
      gameEngine.setRenderer(null);
      bridge.dispose();
      bridgeRef.current = null;
    };
    // 初期化のみ実行（品質変更は handleQualityChange で通知）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleQualityChange = (nextQuality: QualityPreset) => {
    bridgeRef.current?.resize(nextQuality);
  };

  return (
    <ErrorBoundary>
      <div className="relative h-dvh w-screen overflow-hidden bg-slate-950">
        {/* 3D レンダリングキャンバスコンテナ */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {/* 画面オーバーレイ */}
        {screenMode === 'title' && <TitleScreen />}
        {(screenMode === 'playing' ||
          screenMode === 'transition' ||
          screenMode === 'paused' ||
          screenMode === 'chest') && <GameHUD />}

        {/* 戦闘中ステートモーダル */}
        {screenMode === 'paused' && <PauseModal />}
        {screenMode === 'chest' && (rouletteSession ? <SenryobakoRouletteModal /> : <ChestChoiceModal />)}
        {screenMode === 'gameover' && <GameOverModal />}

        {/* 共有モーダル */}
        {activeModal === 'baseUpgrade' && <BaseUpgradeModal />}
        {activeModal === 'battleRecord' && <BattleRecordModal />}
        {activeModal === 'codex' && <EquipmentCodexModal />}
        {activeModal === 'fieldGuide' && <FieldGuideModal />}
        {activeModal === 'settings' && (
          <SettingsModal onQualityChange={handleQualityChange} />
        )}
      </div>
    </ErrorBoundary>
  );
}

export default App;
