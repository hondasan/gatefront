import { Check, Lock, RotateCw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  EQUIPMENT_CATEGORY_LABELS,
  EQUIPMENT_LIST,
  getEquipmentByCategory,
} from '../game/data/equipment';
import { SYNERGY_LIST } from '../game/data/synergies';
import type { EquipmentCategory } from '../game/data/types';
import { gameEngine } from '../game/engine/GameEngine';
import { buildEquipmentModel } from '../game/models/ProceduralModels';
import { gameStore, useGameStore } from '../store/useGameStore';

const CATEGORIES: EquipmentCategory[] = [
  'primary',
  'soldier',
  'bullet',
  'subweapon',
  'armor',
  'summon',
];

export function EquipmentCodexModal() {
  const save = useGameStore((s) => s.save);
  const [activeCategory, setActiveCategory] = useState<EquipmentCategory>('primary');
  const categoryItems = getEquipmentByCategory(activeCategory);
  const [selectedId, setSelectedId] = useState<string>(categoryItems[0].id);

  const selectedDef =
    EQUIPMENT_LIST.find((e) => e.id === selectedId) ?? categoryItems[0];
  const isUnlocked = save.codexUnlocked.includes(selectedDef.id);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const rotRef = useRef({ yaw: 0.6, pitch: 0.25, dragging: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      const canvas = document.createElement('canvas');
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(canvas);

      const width = Math.max(200, container.clientWidth);
      const height = Math.max(160, container.clientHeight);

      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(width, height, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 30);
      camera.position.set(0, 0.85, 3.2);
      camera.lookAt(0, 0.1, 0);

      scene.add(new THREE.HemisphereLight('#e0f2fe', '#0f172a', 1.35));
      const dir = new THREE.DirectionalLight('#ffffff', 1.45);
      dir.position.set(3, 5, 4);
      scene.add(dir);

      // シアンホログラム円環ステージ台座
      const holoGroup = new THREE.Group();
      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.02, 36),
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = -0.68;

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.61, 32),
        new THREE.MeshBasicMaterial({
          color: '#22d3ee',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = -0.66;
      holoGroup.add(outerRing, innerRing);
      scene.add(holoGroup);

      const model = buildEquipmentModel(selectedDef.id);
      model.scale.setScalar(1.12);
      scene.add(model);

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (!rotRef.current.dragging) {
          rotRef.current.yaw += 0.012;
        }
        model.rotation.y = rotRef.current.yaw;
        model.rotation.x = rotRef.current.pitch;
        holoGroup.rotation.y = -rotRef.current.yaw * 0.5;
        renderer?.render(scene, camera);
      };
      animate();
    } catch {
      // WebGL プレビュー非対応環境でもモーダル自体は利用可能にする
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      renderer?.dispose();
    };
  }, [selectedDef.id]);

  const relatedSynergies = SYNERGY_LIST.filter((s) =>
    s.categories.includes(selectedDef.category)
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm">
      <div className="hud-panel relative flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border-t-2 border-t-amber-400">
        <div className="hazard-corner absolute top-0 right-0 h-3 w-24 opacity-85" />
        <div className="flex items-center justify-between border-b border-sky-400/25 px-5 py-3">
          <div>
            <div className="text-[10px] font-black tracking-widest text-sky-300">
              EQUIPMENT CODEX · 3D VIEWER
            </div>
            <h2 className="text-lg font-black text-white">
              装備図鑑 ({save.codexUnlocked.length} / {EQUIPMENT_LIST.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              gameEngine.audio.playClick();
              gameStore.setModal('battleRecord');
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* カテゴリタブ */}
        <div className="flex flex-wrap gap-1.5 border-b border-sky-400/20 bg-slate-900/60 px-4 py-2.5">
          {CATEGORIES.map((cat) => {
            const list = getEquipmentByCategory(cat);
            const unlockedCount = list.filter((item) =>
              save.codexUnlocked.includes(item.id)
            ).length;
            const active = cat === activeCategory;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  gameEngine.audio.playClick();
                  setActiveCategory(cat);
                  setSelectedId(list[0].id);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-black transition ${
                  active
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {EQUIPMENT_CATEGORY_LABELS[cat]} ({unlockedCount}/{list.length})
              </button>
            );
          })}
        </div>

        <div className="scroll-area grid flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-12">
          {/* 左: 3列カードグリッド */}
          <div className="grid grid-cols-2 content-start gap-2 sm:grid-cols-3 md:col-span-5">
            {categoryItems.map((item) => {
              const unlocked = save.codexUnlocked.includes(item.id);
              const selected = item.id === selectedDef.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    gameEngine.audio.playClick();
                    setSelectedId(item.id);
                  }}
                  className={`relative flex flex-col justify-between overflow-hidden rounded-lg border p-2.5 text-left transition ${
                    selected
                      ? 'border-amber-300 bg-amber-500/20 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                      : unlocked
                        ? 'border-amber-400/45 bg-slate-900/85 hover:border-amber-300'
                        : 'border-slate-700/80 bg-slate-900/55 hover:border-sky-400/40'
                  }`}
                >
                  {/* 上部カラーバーアクセント */}
                  <div
                    className="mb-2 h-1 w-full rounded-full"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`text-xs font-black leading-tight ${
                        unlocked ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {item.name}
                    </span>
                    {unlocked ? (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                  </div>
                  <div className="mt-1.5 text-[10px] font-bold text-slate-400">
                    {item.roleTag}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 右: 四隅ターゲット枠付き 3Dプレビュー＆スペック */}
          <div className="flex flex-col gap-3 md:col-span-7">
            <div className="relative h-56 overflow-hidden rounded-xl border border-sky-400/35 bg-gradient-to-b from-slate-900 to-slate-950">
              {/* 四隅ターゲット枠 ┌ ┐ └ ┘ */}
              <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 h-4 w-4 border-t-2 border-l-2 border-cyan-400" />
              <div className="pointer-events-none absolute top-2.5 right-2.5 z-10 h-4 w-4 border-t-2 border-r-2 border-cyan-400" />
              <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 h-4 w-4 border-b-2 border-l-2 border-cyan-400" />
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 h-4 w-4 border-r-2 border-b-2 border-cyan-400" />

              <div
                ref={previewRef}
                onPointerDown={(e) => {
                  rotRef.current.dragging = true;
                  rotRef.current.lastX = e.clientX;
                  rotRef.current.lastY = e.clientY;
                }}
                onPointerMove={(e) => {
                  if (!rotRef.current.dragging) return;
                  rotRef.current.yaw += (e.clientX - rotRef.current.lastX) * 0.015;
                  rotRef.current.pitch = Math.max(
                    -0.8,
                    Math.min(0.8, rotRef.current.pitch + (e.clientY - rotRef.current.lastY) * 0.012)
                  );
                  rotRef.current.lastX = e.clientX;
                  rotRef.current.lastY = e.clientY;
                }}
                onPointerUp={() => {
                  rotRef.current.dragging = false;
                }}
                onPointerLeave={() => {
                  rotRef.current.dragging = false;
                }}
                className="h-full w-full cursor-grab active:cursor-grabbing"
              />
              <div className="pointer-events-none absolute right-4 bottom-3 flex items-center gap-1 rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                <RotateCw className="h-3 w-3" />
                <span>↔ ドラッグ回転</span>
              </div>
              {!isUnlocked && (
                <div className="pointer-events-none absolute top-3 left-5 rounded bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  実戦投入で図鑑登録（プレビュー中）
                </div>
              )}
            </div>

            <div className="rounded-xl border border-sky-400/25 bg-slate-900/75 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-white">{selectedDef.name}</h3>
                <span className="rounded bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
                  {selectedDef.roleTag}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {selectedDef.detailDesc}
              </p>

              {/* 性能バー */}
              <div className="mt-3 space-y-2">
                {selectedDef.metrics.map((m) => (
                  <div key={m.label} className="flex items-center gap-3 text-xs">
                    <span className="w-24 font-bold text-slate-300">{m.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-amber-400"
                        style={{ width: `${m.value}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono font-bold text-amber-300">
                      {m.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* 関連連携 */}
              <div className="mt-4 border-t border-sky-400/20 pt-3">
                <div className="mb-1.5 text-xs font-black text-amber-300">
                  対象となる自動連携（いずれか2系統Lv2で発動）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {relatedSynergies.map((syn) => (
                    <span
                      key={syn.id}
                      title={syn.description}
                      className="rounded border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-200"
                    >
                      [{syn.tagLabel}] {syn.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
