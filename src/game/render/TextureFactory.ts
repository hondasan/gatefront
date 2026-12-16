import * as THREE from 'three';
import type { GateVisualType } from '../data/types';

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type AnyContext2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function createCanvas2D(width: number, height: number): {
  canvas: AnyCanvas;
  ctx: AnyContext2D | null;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, ctx: canvas.getContext('2d') };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

export class TextureFactory {
  private gateTextureCache = new Map<string, THREE.CanvasTexture>();
  private staticCache = new Map<string, THREE.CanvasTexture>();
  private popupCache = new Map<string, THREE.CanvasTexture>();

  getRoadTexture(roadColor: string, lineColor: string): THREE.CanvasTexture {
    const key = `road_${roadColor}_${lineColor}`;
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(512, 512);
    if (ctx) {
      ctx.fillStyle = roadColor;
      ctx.fillRect(0, 0, 512, 512);

      // タイヤ走行痕（4本の薄い暗帯）
      ctx.fillStyle = 'rgba(10, 15, 28, 0.24)';
      ctx.fillRect(72, 0, 26, 512);
      ctx.fillRect(184, 0, 26, 512);
      ctx.fillRect(302, 0, 26, 512);
      ctx.fillRect(414, 0, 26, 512);

      // 微細なアスファルトノイズ
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i < 700; i++) {
        const x = (i * 73) % 512;
        const y = (i * 137) % 512;
        ctx.fillRect(x, y, 2, 4);
      }

      // 横方向 金属伸縮継手ライン（速度知覚の核）
      for (const jy of [0, 256]) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.fillRect(16, jy, 480, 10);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.fillRect(16, jy + 3, 480, 3);
      }

      // 路肩の排水グレーチング（左右周期配置）
      for (let gy = 32; gy < 512; gy += 128) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(6, gy, 16, 42);
        ctx.fillRect(490, gy, 16, 42);
        ctx.fillStyle = '#64748b';
        for (let s = 3; s < 40; s += 7) {
          ctx.fillRect(8, gy + s, 12, 3);
          ctx.fillRect(492, gy + s, 12, 3);
        }
      }

      // 左右路肩の斜めシェブロン（サンプルイメージ準拠のハッチング帯）
      ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
      for (let sy = -32; sy < 544; sy += 44) {
        // 左路肩
        ctx.beginPath();
        ctx.moveTo(28, sy);
        ctx.lineTo(54, sy + 14);
        ctx.lineTo(54, sy + 28);
        ctx.lineTo(28, sy + 14);
        ctx.closePath();
        ctx.fill();
        // 右路肩
        ctx.beginPath();
        ctx.moveTo(484, sy);
        ctx.lineTo(458, sy + 14);
        ctx.lineTo(458, sy + 28);
        ctx.lineTo(484, sy + 14);
        ctx.closePath();
        ctx.fill();
      }

      // 路肩縦線
      ctx.fillStyle = lineColor;
      ctx.fillRect(26, 0, 8, 512);
      ctx.fillRect(54, 0, 4, 512);
      ctx.fillRect(454, 0, 4, 512);
      ctx.fillRect(478, 0, 8, 512);

      // 中央二重実線
      ctx.fillRect(246, 0, 6, 512);
      ctx.fillRect(260, 0, 6, 512);

      // レーン内破線
      ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
      for (let y = 0; y < 512; y += 64) {
        ctx.fillRect(148, y + 8, 5, 32);
        ctx.fillRect(359, y + 8, 5, 32);
      }
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getHazardStripeTexture(): THREE.CanvasTexture {
    const key = 'hazard_stripe';
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 64);
    if (ctx) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#1e293b';
      for (let x = -64; x < 320; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 22, 0);
        ctx.lineTo(x - 10, 64);
        ctx.lineTo(x - 32, 64);
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getBuildingWindowTexture(baseColor: string, glowColor: string): THREE.CanvasTexture {
    const key = `bldg_${baseColor}_${glowColor}`;
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(128, 256);
    if (ctx) {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 128, 256);

      // コンクリート横目地
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      for (let y = 0; y < 256; y += 18) {
        ctx.fillRect(0, y, 128, 2);
      }

      // 横長窓グリッド
      for (let y = 6; y < 248; y += 18) {
        for (let x = 8; x < 118; x += 18) {
          const lit = ((x * 13 + y * 7) % 13) < 2;
          ctx.fillStyle = lit ? glowColor : '#3b4754';
          ctx.globalAlpha = lit ? 0.65 : 0.78;
          ctx.fillRect(x, y, 12, 8);
        }
      }
      ctx.globalAlpha = 1;
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getWaterTexture(waterColor: string): THREE.CanvasTexture {
    const key = `water_${waterColor}`;
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 256);
    if (ctx) {
      ctx.fillStyle = waterColor;
      ctx.fillRect(0, 0, 256, 256);
      // スタイライズされたセルラー風波紋ライン
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = 2;
      const pts: Array<[number, number]> = [
        [32, 32],
        [118, 22],
        [212, 46],
        [68, 108],
        [164, 96],
        [236, 134],
        [28, 188],
        [124, 178],
        [204, 214],
      ];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        const [x3, y3] = pts[(i + 3) % pts.length];
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2 + 14, (y1 + y2) / 2 - 12, x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      for (let y = 16; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(64, y - 8, 128, y + 8, 256, y);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 12);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getPlayerMarkerTexture(danger: boolean = false): THREE.CanvasTexture {
    const key = `player_marker_self_${danger ? 'danger' : 'normal'}`;
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(128, 96);
    if (ctx) {
      ctx.clearRect(0, 0, 128, 96);
      // 逆台形バナー（通常=黄色、危険時=赤色）
      ctx.fillStyle = danger ? '#ef4444' : '#fde047';
      ctx.strokeStyle = danger ? '#ffffff' : '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(16, 10);
      ctx.lineTo(112, 10);
      ctx.lineTo(96, 66);
      ctx.lineTo(64, 86);
      ctx.lineTo(32, 66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = danger ? '#ffffff' : '#0f172a';
      ctx.font = '900 42px "Hiragino Kaku Gothic ProN", "Meiryo", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('自', 64, 41);
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getHitboxRingTexture(danger: boolean = false): THREE.CanvasTexture {
    const key = `hitbox_ring_${danger ? 'danger' : 'normal'}`;
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 256);
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      // 外側半透明円（通常=白、危険時=赤）
      ctx.fillStyle = danger ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(128, 128, 114, 0, Math.PI * 2);
      ctx.fill();

      // 外周リング
      ctx.strokeStyle = danger ? 'rgba(248, 113, 113, 0.85)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(128, 128, 112, 0, Math.PI * 2);
      ctx.stroke();

      // 黒縁付きメインリング（通常=金色、危険時=赤）
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(128, 128, 72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = danger ? '#ef4444' : '#facc15';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(128, 128, 72, 0, Math.PI * 2);
      ctx.stroke();

      // 中心の厳密当たり判定白ドット
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(128, 128, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getGatePanelTexture(
    visualType: GateVisualType,
    labelTop: string,
    labelMain: string,
    labelSub: string,
    invertProgress: number
  ): THREE.CanvasTexture {
    const progBucket = Math.round(invertProgress * 12);
    const key = `${visualType}_${labelTop}_${labelMain}_${labelSub}_${progBucket}`;
    const existing = this.gateTextureCache.get(key);
    if (existing) return existing;

    if (this.gateTextureCache.size > 80) {
      const firstKey = this.gateTextureCache.keys().next().value;
      if (firstKey) {
        this.gateTextureCache.get(firstKey)?.dispose();
        this.gateTextureCache.delete(firstKey);
      }
    }

    const { canvas, ctx } = createCanvas2D(512, 360);
    if (ctx) {
      const colors: Record<
        GateVisualType,
        { bgTop: string; bgBot: string; border: string; accent: string }
      > = {
        blue: { bgTop: '#072a4a', bgBot: '#0b4d82', border: '#38bdf8', accent: '#bae6fd' },
        green: { bgTop: '#063326', bgBot: '#0c6b4d', border: '#34d399', accent: '#a7f3d0' },
        red: { bgTop: '#4a0b0b', bgBot: '#991b1b', border: '#f87171', accent: '#fecaca' },
        weapon: { bgTop: '#083344', bgBot: '#0e7490', border: '#22d3ee', accent: '#cffafe' },
        subweapon: { bgTop: '#064e3b', bgBot: '#15803d', border: '#4ade80', accent: '#dcfce7' },
        summon: { bgTop: '#431407', bgBot: '#c2410c', border: '#fb923c', accent: '#ffedd5' },
        jackpot: { bgTop: '#451a03', bgBot: '#b45309', border: '#facc15', accent: '#fef08a' },
        mystery: { bgTop: '#2e1065', bgBot: '#7e22ce', border: '#facc15', accent: '#fef08a' },
        skill: { bgTop: '#0f172a', bgBot: '#701a75', border: '#e879f9', accent: '#f5d0fe' },
      };
      const palette = colors[visualType];

      ctx.clearRect(0, 0, 512, 360);
      const grad = ctx.createLinearGradient(0, 28, 0, 346);
      grad.addColorStop(0, palette.bgTop);
      grad.addColorStop(1, palette.bgBot);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = grad;
      ctx.fillRect(10, 28, 492, 320);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 30, 488, 316);

      // 四隅の金属コーナーブラケット
      ctx.fillStyle = '#f8fafc';
      const corners: Array<[number, number, number, number]> = [
        [6, 24, 34, 9],
        [6, 24, 9, 34],
        [472, 24, 34, 9],
        [497, 24, 9, 34],
        [6, 343, 34, 9],
        [6, 318, 9, 34],
        [472, 343, 34, 9],
        [497, 318, 9, 34],
      ];
      for (const [cx, cy, cw, ch] of corners) {
        ctx.fillRect(cx, cy, cw, ch);
      }

      // 上段カテゴリ帯（極太大見出し）
      ctx.fillStyle = '#060d1a';
      ctx.beginPath();
      ctx.moveTo(64, 6);
      ctx.lineTo(448, 6);
      ctx.lineTo(476, 78);
      ctx.lineTo(36, 78);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = palette.accent;
      ctx.font = '900 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelTop, 256, 44);

      const isNumericMain =
        labelMain === '?' || (labelMain.length <= 5 && /^[+\-×÷0-9%]+$/.test(labelMain));
      const centerY = visualType === 'red' ? 176 : isNumericMain ? 204 : 178;

      // 左右強調矢印
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.font = '900 34px sans-serif';
      ctx.fillText('▶', 42, centerY);
      ctx.fillText('◀', 470, centerY);

      // 中央 超巨大白文字＋太黒縁取り
      if (isNumericMain) {
        ctx.font = '900 124px sans-serif';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#040812';
        ctx.strokeText(labelMain, 256, centerY);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(labelMain, 256, centerY);
      } else {
        const fontSize = labelMain.length > 8 ? 40 : labelMain.length > 6 ? 48 : 56;
        ctx.font = `900 ${fontSize}px sans-serif`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#040812';
        ctx.strokeText(labelMain, 256, centerY);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(labelMain, 256, centerY);

        if (labelSub) {
          ctx.font = labelTop === '戦術交換' ? '900 34px sans-serif' : 'bold 26px sans-serif';
          ctx.lineWidth = 6;
          ctx.strokeText(labelSub, 256, centerY + 62);
          ctx.fillStyle = labelTop === '戦術交換' ? '#fda4af' : palette.accent;
          ctx.fillText(labelSub, 256, centerY + 62);
        }
      }
      if (visualType === 'mystery' && labelSub) {
        ctx.font = 'bold 28px sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#040812';
        ctx.strokeText(labelSub, 256, 304);
        ctx.fillStyle = '#fde047';
        ctx.fillText(labelSub, 256, 304);
      }

      // 下段: 赤ゲート・ジャックポットゲートのみ専用プログレスゲージを描画
      if (visualType === 'red') {
        ctx.font = '900 26px sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#040812';
        ctx.strokeText('撃って反転!', 256, 266);
        ctx.fillStyle = '#fde047';
        ctx.fillText('撃って反転!', 256, 266);

        // くっきり視認できる黄色い射撃反転プログレスバー
        const barX = 42;
        const barY = 294;
        const barW = 428;
        const barH = 30;
        ctx.fillStyle = 'rgba(6, 13, 26, 0.94)';
        ctx.fillRect(barX, barY, barW, barH);
        const fillW = Math.max(0, Math.min(1, invertProgress)) * (barW - 8);
        if (fillW > 0) {
          const barGrad = ctx.createLinearGradient(barX + 4, 0, barX + barW - 4, 0);
          barGrad.addColorStop(0, '#facc15');
          barGrad.addColorStop(1, '#fef08a');
          ctx.fillStyle = barGrad;
          ctx.fillRect(barX + 4, barY + 4, fillW, barH - 8);
        }
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.strokeRect(barX, barY, barW, barH);
        ctx.fillStyle = 'rgba(6, 13, 26, 0.72)';
        for (let i = 1; i < 8; i++) {
          ctx.fillRect(barX + (barW / 8) * i - 2, barY + 2, 4, barH - 4);
        }
      } else if (visualType === 'jackpot') {
        ctx.font = '900 26px sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#040812';
        ctx.strokeText('撃ってスロット昇格!', 256, 266);
        ctx.fillStyle = '#fef08a';
        ctx.fillText('撃ってスロット昇格!', 256, 266);

        const segments = 4;
        const segW = 94;
        const gap = 14;
        const startX = 44;
        const filledSegs = Math.round(invertProgress * segments);
        for (let i = 0; i < segments; i++) {
          ctx.fillStyle = i < filledSegs ? '#fde047' : 'rgba(28, 12, 2, 0.9)';
          ctx.fillRect(startX + i * (segW + gap), 296, segW, 26);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.gateTextureCache.set(key, tex);
    return tex;
  }

  getPopupTexture(text: string, color: string): THREE.CanvasTexture {
    const key = `${text}|${color}`;
    const existing = this.popupCache.get(key);
    if (existing) return existing;

    if (this.popupCache.size >= 96) {
      const oldestKey = this.popupCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.popupCache.get(oldestKey)?.dispose();
        this.popupCache.delete(oldestKey);
      }
    }

    const { canvas, ctx } = createCanvas2D(256, 64);
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      ctx.font = '900 34px "Hiragino Kaku Gothic ProN", "Meiryo", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.strokeText(text, 128, 34);
      ctx.fillStyle = color;
      ctx.fillText(text, 128, 34);
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.popupCache.set(key, tex);
    return tex;
  }

  getSafeLaneArrowTexture(): THREE.CanvasTexture {
    const key = 'safe_lane_arrows';
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 256);
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(0, 0, 256, 256);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const cy of [46, 132, 218]) {
        ctx.strokeStyle = 'rgba(6, 78, 59, 0.65)';
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(58, cy - 28);
        ctx.lineTo(128, cy + 18);
        ctx.lineTo(198, cy - 28);
        ctx.stroke();

        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(58, cy - 28);
        ctx.lineTo(128, cy + 18);
        ctx.lineTo(198, cy - 28);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3.2);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getYellowDashedRectTexture(): THREE.CanvasTexture {
    const key = 'yellow_dashed_rect';
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 512);
    if (ctx) {
      ctx.clearRect(0, 0, 256, 512);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.10)';
      ctx.fillRect(10, 10, 236, 492);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 10;
      ctx.setLineDash([34, 20]);
      ctx.strokeRect(12, 12, 232, 488);
      ctx.setLineDash([]);
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  getBreakReticleTexture(): THREE.CanvasTexture {
    const key = 'boss_break_reticle';
    const existing = this.staticCache.get(key);
    if (existing) return existing;

    const { canvas, ctx } = createCanvas2D(256, 256);
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);
      // 黒縁取りで背景を問わずくっきり見える「◎＋×」照準レティクル
      const drawReticle = (color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(128, 128, 92, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(128, 128, 52, 0, Math.PI * 2);
        ctx.stroke();

        // 斜め × クロス
        ctx.beginPath();
        ctx.moveTo(56, 56);
        ctx.lineTo(200, 200);
        ctx.moveTo(200, 56);
        ctx.lineTo(56, 200);
        ctx.stroke();

        // 上下左右の外周目盛り
        ctx.beginPath();
        ctx.moveTo(128, 12);
        ctx.lineTo(128, 44);
        ctx.moveTo(128, 212);
        ctx.lineTo(128, 244);
        ctx.moveTo(12, 128);
        ctx.lineTo(44, 128);
        ctx.moveTo(212, 128);
        ctx.lineTo(244, 128);
        ctx.stroke();
      };

      drawReticle('rgba(2, 6, 23, 0.85)', 16);
      drawReticle('#ffffff', 9);
    }

    const tex = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.staticCache.set(key, tex);
    return tex;
  }

  dispose(): void {
    for (const tex of this.staticCache.values()) tex.dispose();
    for (const tex of this.gateTextureCache.values()) tex.dispose();
    for (const tex of this.popupCache.values()) tex.dispose();
    this.staticCache.clear();
    this.gateTextureCache.clear();
    this.popupCache.clear();
  }
}
