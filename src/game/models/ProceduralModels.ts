import * as THREE from 'three';
import { BOSS_DEFS } from '../data/bosses';
import { EQUIPMENT_MAP } from '../data/equipment';
import type { BossId, EnemyVisualKind } from '../data/types';

function makeMat(
  color: string | number,
  options: {
    emissive?: string | number;
    emissiveIntensity?: number;
    metalness?: number;
    roughness?: number;
  } = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    metalness: options.metalness ?? 0.3,
    roughness: options.roughness ?? 0.45,
  });
}

/**
 * 本格SD隊長モデル：丸みあるヘルメット・シアンバイザー・緑十字バックパック・テーパー赤マフラー・歩行関節・リコイル銃
 */
export function buildCaptainModel(): {
  root: THREE.Group;
  upperBody: THREE.Group;
  scarf: THREE.Object3D;
  weaponAnchor: THREE.Group;
  weaponRecoilGroup: THREE.Group;
  heavyArmorGroup: THREE.Group;
  evoTier1: THREE.Group;
  evoTier2: THREE.Group;
  evoTier3: THREE.Group;
  muzzleFlash: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
} {
  const root = new THREE.Group();
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.42, 0);
  root.add(upperBody);

  const blueMat = makeMat('#2563eb', { metalness: 0.38, roughness: 0.32 });
  const darkBlueMat = makeMat('#1e3a8a', { metalness: 0.45, roughness: 0.38 });
  const goldMat = makeMat('#facc15', { metalness: 0.5, roughness: 0.28 });
  const silverMat = makeMat('#cbd5e1', { metalness: 0.68, roughness: 0.24 });
  const visorMat = makeMat('#38bdf8', {
    emissive: '#38bdf8',
    emissiveIntensity: 1.0,
  });
  const scarfMat = makeMat('#ef4444', { roughness: 0.62 });
  const packMat = makeMat('#334155', { metalness: 0.4 });
  const whiteMat = makeMat('#f8fafc', { roughness: 0.4 });
  const crossMat = makeMat('#34d399', {
    emissive: '#10b981',
    emissiveIntensity: 1.2,
  });

  // 独立可動する左右脚
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.38, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.38, 0);

  for (const legGroup of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.26), darkBlueMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.29), goldMat);
    knee.position.set(0, -0.2, -0.02);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.36), blueMat);
    boot.position.set(0, -0.31, -0.04);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.05, 0.38), goldMat);
    sole.position.set(0, -0.36, -0.04);
    legGroup.add(thigh, knee, boot, sole);
    root.add(legGroup);
  }

  // 胴体（upperBody相対Y = worldY - 0.42）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.44), blueMat);
  torso.position.set(0, 0.24, 0);
  torso.castShadow = true;
  upperBody.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.32, 0.12), darkBlueMat);
  chestPlate.position.set(0, 0.3, -0.22);
  upperBody.add(chestPlate);

  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.48), goldMat);
  chestTrim.position.set(0, 0.34, 0);
  upperBody.add(chestTrim);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.46), goldMat);
  belt.position.set(0, 0.01, 0);
  upperBody.add(belt);

  // 独立可動する左右腕＋丸みある肩アーマー（両手で銃を前方へ構える姿勢）
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.44, 0.42, 0);
  leftArm.rotation.set(-0.68, 0, 0.22);
  const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), blueMat);
  leftShoulder.scale.set(1.0, 0.9, 1.1);
  leftShoulder.castShadow = true;
  const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.32), goldMat);
  leftRim.position.y = 0.14;
  const leftForearm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.24), darkBlueMat);
  leftForearm.position.set(0.06, -0.2, -0.1);
  leftArm.add(leftShoulder, leftRim, leftForearm);
  upperBody.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 0.42, 0);
  rightArm.rotation.set(-0.78, 0, 0);
  const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), blueMat);
  rightShoulder.scale.set(1.0, 0.9, 1.1);
  rightShoulder.castShadow = true;
  const rightRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.32), goldMat);
  rightRim.position.y = 0.14;
  const rightForearm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.24), darkBlueMat);
  rightForearm.position.set(0, -0.2, -0.1);
  rightArm.add(rightShoulder, rightRim, rightForearm);
  upperBody.add(rightArm);

  // 白枠付き 大きく鮮やかに光る緑十字バックパック
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.26), packMat);
  backpack.position.set(0, 0.28, 0.32);
  backpack.castShadow = true;
  upperBody.add(backpack);

  const packFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.04), whiteMat);
  packFrame.position.set(0, 0.28, 0.44);
  upperBody.add(packFrame);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.06), crossMat);
  crossH.position.set(0, 0.28, 0.46);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.06), crossMat);
  crossV.position.set(0, 0.28, 0.46);
  upperBody.add(crossH, crossV);

  // 丸みあるSDヘルメット＋顎ガード＋大きくカーブしたシアンバイザー＋イヤーポッド＋アンテナ
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.86, 0);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), blueMat);
  dome.scale.set(1.05, 0.95, 1.02);
  dome.castShadow = true;
  headGroup.add(dome);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.48), darkBlueMat);
  jaw.position.set(0, -0.16, -0.06);
  headGroup.add(jaw);

  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.64), goldMat);
  crest.position.set(0, 0.33, 0.02);
  headGroup.add(crest);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.37, 0.18, 16, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
    visorMat
  );
  visor.rotation.y = Math.PI;
  visor.position.set(0, -0.02, -0.06);
  headGroup.add(visor);

  for (const side of [-0.38, 0.38]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 14), silverMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(side, -0.02, 0.02);
    const podRing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), goldMat);
    podRing.rotation.z = Math.PI / 2;
    podRing.position.set(side, -0.02, 0.02);
    headGroup.add(pod, podRing);
  }

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.32, 8), goldMat);
  antenna.position.set(-0.28, 0.36, 0.1);
  antenna.rotation.z = 0.18;
  headGroup.add(antenna);
  upperBody.add(headGroup);

  // 先端テーパーの赤マフラー（3段）
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.14, 14), scarfMat);
  collar.position.set(0, 0.54, 0.02);
  upperBody.add(collar);

  const scarf = new THREE.Group();
  scarf.position.set(-0.2, 0.53, 0.2);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.56), scarfMat);
  s1.position.set(-0.18, 0.02, 0.24);
  s1.rotation.y = -0.52;
  s1.rotation.x = 0.12;
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.52), scarfMat);
  s2.position.set(-0.48, 0.07, 0.48);
  s2.rotation.y = -0.78;
  s2.rotation.x = 0.18;
  const s3 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 6), scarfMat);
  s3.rotation.x = Math.PI / 2;
  s3.rotation.z = 0.85;
  s3.position.set(-0.78, 0.12, 0.66);
  scarf.add(s1, s2, s3);
  upperBody.add(scarf);

  // 右手武器アンカー＋リコイルグループ（銃口先端を z = -1.05 付近へ合わせる）
  const weaponRecoilGroup = new THREE.Group();
  weaponRecoilGroup.position.set(0.36, 0.42, -0.32);
  const weaponAnchor = new THREE.Group();
  const gun = buildEquipmentModel('primary_blue_falcon');
  gun.scale.setScalar(0.82);
  weaponAnchor.add(gun);
  weaponRecoilGroup.add(weaponAnchor);
  upperBody.add(weaponRecoilGroup);

  // マズルフラッシュ（鋭い十字＋星型の白黄色閃光・加算合成）
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0.36, 0.46, -1.1);
  const flashMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.1), flashMat);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.1), flashMat);
  const f3 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.08), coreMat);
  f3.rotation.z = Math.PI / 4;
  const f4 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.08), coreMat);
  f4.rotation.z = -Math.PI / 4;
  const fCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 6), coreMat);
  fCone.rotation.x = -Math.PI / 2;
  fCone.position.z = -0.22;
  muzzleFlash.add(f1, f2, f3, f4, fCone);
  muzzleFlash.visible = false;
  upperBody.add(muzzleFlash);

  // 装甲取得時の大型肩アーマー＆胸部コアリング
  const heavyArmorGroup = new THREE.Group();
  for (const side of [-0.6, 0.6]) {
    const bigPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.52), goldMat);
    bigPauldron.position.set(side, 0.52, 0);
    bigPauldron.rotation.z = side < 0 ? 0.24 : -0.24;
    heavyArmorGroup.add(bigPauldron);
  }
  const chestCore = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 16), visorMat);
  chestCore.position.set(0, 0.3, -0.28);
  heavyArmorGroup.add(chestCore);
  heavyArmorGroup.visible = false;
  upperBody.add(heavyArmorGroup);

  const evoTier1 = new THREE.Group();
  for (const sx of [-0.46, 0.46]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.36), goldMat);
    pad.position.set(sx, 0.48, 0);
    evoTier1.add(pad);
  }
  evoTier1.visible = false;
  upperBody.add(evoTier1);

  const evoTier2 = new THREE.Group();
  const exoYellow = makeMat('#facc15', { metalness: 0.35, roughness: 0.3 });
  const exoOrange = makeMat('#f97316', { emissive: '#ea580c', emissiveIntensity: 0.5 });
  for (const sx of [-0.62, 0.62]) {
    const megaSh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.54), exoYellow);
    megaSh.position.set(sx, 0.52, 0);
    evoTier2.add(megaSh);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.16), exoOrange);
    fin.position.set(sx * 0.45, 0.7, 0.42);
    fin.rotation.z = sx < 0 ? 0.45 : -0.45;
    evoTier2.add(fin);
  }
  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 18), packMat);
  reactorRing.position.set(0, 0.3, 0.44);
  const reactorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 14), visorMat);
  reactorCore.rotation.x = Math.PI / 2;
  reactorCore.position.set(0, 0.3, 0.44);
  evoTier2.add(reactorRing, reactorCore);
  evoTier2.visible = false;
  upperBody.add(evoTier2);

  const evoTier3 = new THREE.Group();
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.12), visorMat);
    wing.position.set(sx * 0.85, 0.6, 0.36);
    wing.rotation.z = sx * -0.25;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.42), packMat);
    pod.position.set(sx * 0.58, 0.76, -0.05);
    evoTier3.add(wing, pod);
  }
  evoTier3.visible = false;
  upperBody.add(evoTier3);

  return {
    root,
    upperBody,
    scarf,
    weaponAnchor,
    weaponRecoilGroup,
    heavyArmorGroup,
    evoTier1,
    evoTier2,
    evoTier3,
    muzzleFlash,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
  };
}

/**
 * 敵・随伴兵士プール用の共有ジオメトリ＆共有マテリアル（1回のみ生成）
 */
export interface SharedUnitAssets {
  geoSphereHead: THREE.SphereGeometry;
  geoEnemyTorso: THREE.BoxGeometry;
  geoEnemyArm: THREE.BoxGeometry;
  geoEnemyShoulder: THREE.SphereGeometry;
  geoEnemyLeg: THREE.BoxGeometry;
  geoEnemyVisor: THREE.BoxGeometry;
  geoSpiderBody: THREE.SphereGeometry;
  geoSpiderLeg: THREE.BoxGeometry;
  geoTankHull: THREE.BoxGeometry;
  geoTankWheel: THREE.CylinderGeometry;
  geoTankTurret: THREE.BoxGeometry;
  geoTankBarrel: THREE.CylinderGeometry;
  geoDroneBody: THREE.BoxGeometry;
  geoDroneRotor: THREE.TorusGeometry;
  geoBarricadeBoard: THREE.BoxGeometry;
  geoBarricadeLeg: THREE.BoxGeometry;
  geoBarricadeLight: THREE.SphereGeometry;
  geoShieldRing: THREE.TorusGeometry;
  geoHpBarBg: THREE.PlaneGeometry;
  geoHpBarFill: THREE.PlaneGeometry;
  geoSoldierBody: THREE.BoxGeometry;
  geoSoldierHead: THREE.SphereGeometry;
  geoSoldierVisor: THREE.CylinderGeometry;
  geoSoldierLeg: THREE.BoxGeometry;
  geoSoldierGun: THREE.BoxGeometry;
  geoJetCone: THREE.ConeGeometry;
  geoScanCone: THREE.ConeGeometry;
  geoWingBlade: THREE.BoxGeometry;
  geoCoreOrb: THREE.SphereGeometry;
  geoAuraRing: THREE.TorusGeometry;
  geoBarrelBody: THREE.CylinderGeometry;
  geoBarrelBand: THREE.CylinderGeometry;

  matFlash: THREE.MeshBasicMaterial;
  matDarkMetal: THREE.MeshStandardMaterial;
  matObsidian: THREE.MeshStandardMaterial;
  matRedArmor: THREE.MeshStandardMaterial;
  matDarkRedArmor: THREE.MeshStandardMaterial;
  matMechDarkRed: THREE.MeshStandardMaterial;
  matYellowArmor: THREE.MeshStandardMaterial;
  matYellowVisor: THREE.MeshBasicMaterial;
  matCrimsonGlow: THREE.MeshBasicMaterial;
  matPurpleArmor: THREE.MeshStandardMaterial;
  matSpiderDark: THREE.MeshStandardMaterial;
  matPurpleGlow: THREE.MeshBasicMaterial;
  matOrangeArmor: THREE.MeshStandardMaterial;
  matBlueDrone: THREE.MeshStandardMaterial;
  matCyanVisor: THREE.MeshBasicMaterial;
  matCyanJet: THREE.MeshBasicMaterial;
  matScanLaser: THREE.MeshBasicMaterial;
  matBarrelRed: THREE.MeshStandardMaterial;
  matShadowArmor: THREE.MeshStandardMaterial;
  matBarricadeYellow: THREE.MeshStandardMaterial;
  matRedAlert: THREE.MeshBasicMaterial;
  matHpBg: THREE.MeshBasicMaterial;
  matHpFill: THREE.MeshBasicMaterial;
  matSoldierBlue: THREE.MeshStandardMaterial;
  matSoldierCyanHelm: THREE.MeshStandardMaterial;
  matSoldierGold: THREE.MeshStandardMaterial;
}

export function createSharedUnitAssets(): SharedUnitAssets {
  return {
    geoSphereHead: new THREE.SphereGeometry(0.32, 12, 10),
    geoEnemyTorso: new THREE.BoxGeometry(0.54, 0.44, 0.42),
    geoEnemyArm: new THREE.BoxGeometry(0.18, 0.34, 0.22),
    geoEnemyShoulder: new THREE.SphereGeometry(0.16, 10, 8),
    geoEnemyLeg: new THREE.BoxGeometry(0.2, 0.32, 0.24),
    geoEnemyVisor: new THREE.BoxGeometry(0.36, 0.12, 0.12),
    geoSpiderBody: new THREE.SphereGeometry(0.38, 12, 10),
    geoSpiderLeg: new THREE.BoxGeometry(0.42, 0.08, 0.09),
    geoTankHull: new THREE.BoxGeometry(0.95, 0.48, 1.15),
    geoTankWheel: new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12),
    geoTankTurret: new THREE.BoxGeometry(0.54, 0.34, 0.56),
    geoTankBarrel: new THREE.CylinderGeometry(0.07, 0.08, 0.72, 8),
    geoDroneBody: new THREE.BoxGeometry(0.56, 0.24, 0.72),
    geoDroneRotor: new THREE.TorusGeometry(0.24, 0.04, 6, 14),
    geoBarricadeBoard: new THREE.BoxGeometry(1.75, 0.72, 0.24),
    geoBarricadeLeg: new THREE.BoxGeometry(0.14, 0.75, 0.56),
    geoBarricadeLight: new THREE.SphereGeometry(0.11, 8, 8),
    geoShieldRing: new THREE.TorusGeometry(0.75, 0.06, 8, 22),
    geoHpBarBg: new THREE.PlaneGeometry(0.95, 0.12),
    geoHpBarFill: new THREE.PlaneGeometry(0.9, 0.08),
    geoSoldierBody: new THREE.BoxGeometry(0.44, 0.42, 0.34),
    geoSoldierHead: new THREE.SphereGeometry(0.26, 12, 10),
    geoSoldierVisor: new THREE.CylinderGeometry(0.25, 0.25, 0.12, 12, 1, false, -0.9, 1.8),
    geoSoldierLeg: new THREE.BoxGeometry(0.16, 0.28, 0.18),
    geoSoldierGun: new THREE.BoxGeometry(0.14, 0.16, 0.68),
    geoJetCone: new THREE.ConeGeometry(0.08, 0.34, 8),
    geoScanCone: new THREE.ConeGeometry(0.75, 2.2, 12, 1, true),
    geoWingBlade: new THREE.BoxGeometry(0.58, 0.06, 0.28),
    geoCoreOrb: new THREE.SphereGeometry(0.22, 12, 10),
    geoAuraRing: new THREE.TorusGeometry(0.88, 0.05, 6, 24),
    geoBarrelBody: new THREE.CylinderGeometry(0.42, 0.42, 1.05, 14),
    geoBarrelBand: new THREE.CylinderGeometry(0.435, 0.435, 0.16, 14),

    matFlash: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    matDarkMetal: makeMat('#1e293b', { metalness: 0.68, roughness: 0.34 }),
    matObsidian: makeMat('#0f172a', { metalness: 0.72, roughness: 0.3 }),
    matRedArmor: makeMat('#b91c1c', { metalness: 0.55, roughness: 0.32 }),
    matDarkRedArmor: makeMat('#7f1d1d', { metalness: 0.58, roughness: 0.35 }),
    matMechDarkRed: makeMat('#450a0a', { metalness: 0.62, roughness: 0.32 }),
    matYellowArmor: makeMat('#facc15', { metalness: 0.52, roughness: 0.28 }),
    matYellowVisor: new THREE.MeshBasicMaterial({ color: '#fde047' }),
    matCrimsonGlow: new THREE.MeshBasicMaterial({ color: '#ff2a4d' }),
    matPurpleArmor: makeMat('#5b21b6', { metalness: 0.5, roughness: 0.34 }),
    matSpiderDark: makeMat('#1e1b4b', { metalness: 0.65, roughness: 0.32 }),
    matPurpleGlow: new THREE.MeshBasicMaterial({ color: '#c084fc' }),
    matOrangeArmor: makeMat('#ea580c', { metalness: 0.48, roughness: 0.34 }),
    matBlueDrone: makeMat('#0f172a', { metalness: 0.7, roughness: 0.28 }),
    matCyanVisor: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    matCyanJet: new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
    }),
    matScanLaser: new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    matBarrelRed: makeMat('#dc2626', {
      metalness: 0.45,
      roughness: 0.32,
      emissive: '#7f1d1d',
      emissiveIntensity: 0.35,
    }),
    matShadowArmor: makeMat('#312e81', { emissive: '#4f46e5', emissiveIntensity: 0.5 }),
    matBarricadeYellow: makeMat('#eab308', { roughness: 0.45 }),
    matRedAlert: new THREE.MeshBasicMaterial({ color: '#ef4444' }),
    matHpBg: new THREE.MeshBasicMaterial({ color: '#090d16', side: THREE.DoubleSide }),
    matHpFill: new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide }),
    matSoldierBlue: makeMat('#2563eb', { metalness: 0.35, roughness: 0.35 }),
    matSoldierCyanHelm: makeMat('#0ea5e9', { metalness: 0.35, roughness: 0.32 }),
    matSoldierGold: makeMat('#facc15', { metalness: 0.45, roughness: 0.3 }),
  };
}

export interface EnemyModelInstance {
  root: THREE.Group;
  kind: EnemyVisualKind;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  rotors?: THREE.Object3D[];
  shieldRing?: THREE.Object3D;
  turret?: THREE.Object3D;
  coreOrb?: THREE.Object3D;
  auraRing?: THREE.Object3D;
  beacon?: THREE.Object3D;
  flashTargets: Array<{ mesh: THREE.Mesh; baseMat: THREE.Material }>;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
}

export function buildEnemyUnitModel(
  kind: EnemyVisualKind,
  a: SharedUnitAssets
): EnemyModelInstance {
  const root = new THREE.Group();
  const flashTargets: Array<{ mesh: THREE.Mesh; baseMat: THREE.Material }> = [];
  const register = (mesh: THREE.Mesh, baseMat: THREE.Material) => {
    mesh.castShadow = false;
    flashTargets.push({ mesh, baseMat });
    return mesh;
  };

  let leftLeg: THREE.Object3D | undefined;
  let rightLeg: THREE.Object3D | undefined;
  let leftArm: THREE.Object3D | undefined;
  let rightArm: THREE.Object3D | undefined;
  let rotors: THREE.Object3D[] | undefined;
  let shieldRing: THREE.Object3D | undefined;
  let turret: THREE.Object3D | undefined;
  let coreOrb: THREE.Object3D | undefined;
  let auraRing: THREE.Object3D | undefined;
  let beacon: THREE.Object3D | undefined;

  if (kind === 'robot' || kind === 'miniboss' || kind === 'shadow') {
    const bodyMat =
      kind === 'shadow'
        ? a.matShadowArmor
        : kind === 'miniboss'
          ? a.matMechDarkRed
          : a.matObsidian;
    const armorMat =
      kind === 'shadow'
        ? a.matShadowArmor
        : kind === 'miniboss'
          ? a.matRedArmor
          : a.matDarkMetal;
    const trimMat = kind === 'miniboss' ? a.matYellowArmor : a.matRedArmor;
    const glowMat = kind === 'shadow' ? a.matCyanVisor : a.matCrimsonGlow;

    const torso = register(new THREE.Mesh(a.geoEnemyTorso, bodyMat), bodyMat);
    torso.position.y = 0.58;
    root.add(torso);

    // 胸部装甲＋発光リアクターコア
    const chest = register(new THREE.Mesh(a.geoEnemyArm, armorMat), armorMat);
    chest.scale.set(2.3, 0.85, 1.05);
    chest.position.set(0, 0.64, 0.16);
    root.add(chest);

    const reactor = new THREE.Mesh(a.geoCoreOrb, kind === 'shadow' ? a.matCyanVisor : a.matOrangeArmor);
    reactor.scale.setScalar(0.42);
    reactor.position.set(0, 0.64, 0.28);
    root.add(reactor);
    coreOrb = reactor;

    // 背面小型ジェット噴射コーン2基
    for (const jx of [-0.14, 0.14]) {
      const jet = new THREE.Mesh(a.geoJetCone, a.matCyanJet);
      jet.rotation.x = Math.PI / 2;
      jet.position.set(jx, 0.6, -0.34);
      root.add(jet);
    }

    const head = register(new THREE.Mesh(a.geoSphereHead, armorMat), armorMat);
    head.scale.set(0.95, 0.88, 1.05);
    head.position.set(0, 1.02, 0);
    root.add(head);

    // 真紅スリットバイザー発光
    const visor = new THREE.Mesh(a.geoEnemyVisor, glowMat);
    visor.scale.set(1.15, 0.65, 1.0);
    visor.position.set(0, 1.01, 0.27);
    root.add(visor);

    const lLeg = new THREE.Group();
    lLeg.position.set(-0.17, 0.34, 0);
    lLeg.add(register(new THREE.Mesh(a.geoEnemyLeg, bodyMat), bodyMat));
    lLeg.children[0].position.y = -0.17;
    const rLeg = new THREE.Group();
    rLeg.position.set(0.17, 0.34, 0);
    rLeg.add(register(new THREE.Mesh(a.geoEnemyLeg, bodyMat), bodyMat));
    rLeg.children[0].position.y = -0.17;
    root.add(lLeg, rLeg);
    leftLeg = lLeg;
    rightLeg = rLeg;

    // 傾斜した肩アーマー＋腕部武装
    const lArm = new THREE.Group();
    lArm.position.set(-0.4, 0.75, 0);
    const lSh = register(new THREE.Mesh(a.geoEnemyShoulder, trimMat), trimMat);
    lSh.scale.set(1.3, 1.05, 1.35);
    lSh.rotation.z = 0.28;
    const lFore = register(new THREE.Mesh(a.geoEnemyArm, armorMat), armorMat);
    lFore.position.y = -0.22;
    lArm.add(lSh, lFore);

    const rArm = new THREE.Group();
    rArm.position.set(0.4, 0.75, 0);
    const rSh = register(new THREE.Mesh(a.geoEnemyShoulder, trimMat), trimMat);
    rSh.scale.set(1.3, 1.05, 1.35);
    rSh.rotation.z = -0.28;
    const rFore = register(new THREE.Mesh(a.geoEnemyArm, armorMat), armorMat);
    rFore.position.y = -0.22;
    rArm.add(rSh, rFore);
    root.add(lArm, rArm);
    leftArm = lArm;
    rightArm = rArm;

    if (kind === 'miniboss') {
      shieldRing = new THREE.Mesh(a.geoShieldRing, a.matYellowVisor);
      shieldRing.rotation.x = Math.PI / 2;
      shieldRing.position.y = 0.65;
      root.add(shieldRing);

      auraRing = new THREE.Mesh(a.geoAuraRing, a.matCrimsonGlow);
      auraRing.rotation.x = Math.PI / 2;
      auraRing.position.y = 0.08;
      root.add(auraRing);
    }
  } else if (kind === 'spider') {
    const carapace = register(new THREE.Mesh(a.geoSpiderBody, a.matSpiderDark), a.matSpiderDark);
    carapace.scale.set(1.12, 0.7, 1.25);
    carapace.position.set(0, 0.42, 0.05);
    root.add(carapace);

    // 紫ネオン腹部エネルギー球
    const abdomen = new THREE.Mesh(a.geoCoreOrb, a.matPurpleGlow);
    abdomen.scale.set(1.05, 0.85, 1.15);
    abdomen.position.set(0, 0.48, -0.34);
    root.add(abdomen);
    coreOrb = abdomen;

    // 複数の赤アイセンサー
    for (const [ex, ey, ez] of [
      [-0.16, 0.45, 0.4],
      [0, 0.5, 0.44],
      [0.16, 0.45, 0.4],
    ] as const) {
      const eye = new THREE.Mesh(a.geoBarricadeLight, a.matCrimsonGlow);
      eye.scale.setScalar(0.45);
      eye.position.set(ex, ey, ez);
      root.add(eye);
    }

    // 鋭角な多関節ブレード脚（左右3本ずつ）
    const lLeg = new THREE.Group();
    const rLeg = new THREE.Group();
    for (const [lz, yaw] of [
      [-0.22, -0.32],
      [0, 0],
      [0.22, 0.32],
    ] as const) {
      const ll = register(new THREE.Mesh(a.geoSpiderLeg, a.matObsidian), a.matObsidian);
      ll.position.set(-0.46, 0.25, lz);
      ll.rotation.set(0, yaw, 0.58);
      lLeg.add(ll);
      const rl = register(new THREE.Mesh(a.geoSpiderLeg, a.matObsidian), a.matObsidian);
      rl.position.set(0.46, 0.25, lz);
      rl.rotation.set(0, -yaw, -0.58);
      rLeg.add(rl);
    }
    root.add(lLeg, rLeg);
    leftLeg = lLeg;
    rightLeg = rLeg;
  } else if (kind === 'tank') {
    const hull = register(new THREE.Mesh(a.geoTankHull, a.matObsidian), a.matObsidian);
    hull.position.y = 0.4;
    root.add(hull);

    // 傾斜フロント装甲＋黄黒警戒ストライプ
    const frontPlate = register(new THREE.Mesh(a.geoEnemyTorso, a.matDarkMetal), a.matDarkMetal);
    frontPlate.scale.set(1.75, 0.52, 0.72);
    frontPlate.rotation.x = 0.45;
    frontPlate.position.set(0, 0.38, 0.62);
    root.add(frontPlate);

    for (const sx of [-0.5, 0.5]) {
      const stripe = register(new THREE.Mesh(a.geoEnemyArm, a.matYellowArmor), a.matYellowArmor);
      stripe.scale.set(0.25, 0.45, 4.6);
      stripe.position.set(sx, 0.44, 0);
      root.add(stripe);
    }

    for (const wx of [-0.54, 0.54]) {
      for (const wz of [-0.38, 0, 0.38]) {
        const wheel = register(new THREE.Mesh(a.geoTankWheel, a.matDarkMetal), a.matDarkMetal);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.24, wz);
        root.add(wheel);
      }
    }

    // 独立旋回する二連砲塔＋発光砲口
    const turretGrp = new THREE.Group();
    turretGrp.position.set(0, 0.78, -0.05);
    const turretBody = register(new THREE.Mesh(a.geoTankTurret, a.matRedArmor), a.matRedArmor);
    turretGrp.add(turretBody);
    for (const bx of [-0.14, 0.14]) {
      const barrel = register(new THREE.Mesh(a.geoTankBarrel, a.matDarkMetal), a.matDarkMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.02, 0.54);
      const muzzle = new THREE.Mesh(a.geoBarricadeLight, a.matCrimsonGlow);
      muzzle.scale.setScalar(0.55);
      muzzle.position.set(bx, 0.02, 0.9);
      turretGrp.add(barrel, muzzle);
    }
    root.add(turretGrp);
    turret = turretGrp;
  } else if (kind === 'drone') {
    const body = register(new THREE.Mesh(a.geoDroneBody, a.matBlueDrone), a.matBlueDrone);
    body.position.y = 0.35;
    root.add(body);

    // 逆ガル翼（V字ウイング）
    for (const side of [-1, 1] as const) {
      const wing = register(new THREE.Mesh(a.geoWingBlade, a.matDarkMetal), a.matDarkMetal);
      wing.position.set(side * 0.45, 0.42, -0.05);
      wing.rotation.z = side * 0.32;
      wing.rotation.y = side * -0.25;
      root.add(wing);
    }

    const sensor = new THREE.Mesh(a.geoBarricadeLight, a.matCyanVisor);
    sensor.position.set(0, 0.26, 0.35);
    root.add(sensor);

    // 下部から地面へ伸びる赤いスキャン／照準レーザー円錐
    const scanCone = new THREE.Mesh(a.geoScanCone, a.matScanLaser);
    scanCone.position.set(0, -0.78, 0.2);
    root.add(scanCone);

    rotors = [];
    for (const rx of [-0.52, 0.52]) {
      const r = new THREE.Mesh(a.geoDroneRotor, a.matCyanVisor);
      r.rotation.x = Math.PI / 2;
      r.position.set(rx, 0.54, 0);
      root.add(r);
      rotors.push(r);
    }
  } else if (kind === 'golden_drone') {
    const body = register(new THREE.Mesh(a.geoDroneBody, a.matYellowArmor), a.matYellowArmor);
    body.scale.set(1.25, 1.1, 1.25);
    body.position.y = 0.42;
    root.add(body);

    const core = new THREE.Mesh(a.geoCoreOrb, a.matOrangeArmor);
    core.scale.setScalar(1.05);
    core.position.set(0, 0.48, 0);
    root.add(core);
    coreOrb = core;

    for (const side of [-1, 1] as const) {
      const wing = register(new THREE.Mesh(a.geoWingBlade, a.matSoldierGold), a.matSoldierGold);
      wing.scale.set(1.25, 1.0, 1.15);
      wing.position.set(side * 0.58, 0.46, -0.05);
      wing.rotation.z = side * 0.25;
      root.add(wing);
    }

    const aura = new THREE.Mesh(a.geoShieldRing, a.matYellowVisor);
    aura.rotation.x = Math.PI / 2;
    aura.position.set(0, 0.45, 0);
    root.add(aura);
    auraRing = aura;

    const scanCone = new THREE.Mesh(a.geoScanCone, a.matYellowVisor);
    scanCone.position.set(0, -0.82, 0.1);
    root.add(scanCone);

    rotors = [];
    for (const rx of [-0.62, 0.62]) {
      const r = new THREE.Mesh(a.geoDroneRotor, a.matYellowVisor);
      r.rotation.x = Math.PI / 2;
      r.position.set(rx, 0.62, 0);
      root.add(r);
      rotors.push(r);
    }
  } else if (kind === 'mech') {
    const torso = register(new THREE.Mesh(a.geoTankHull, a.matMechDarkRed), a.matMechDarkRed);
    torso.scale.set(1.1, 1.55, 0.92);
    torso.position.y = 0.96;
    root.add(torso);

    // 脈動する胸部エネルギーコア
    const core = new THREE.Mesh(a.geoCoreOrb, a.matCrimsonGlow);
    core.scale.setScalar(1.1);
    core.position.set(0, 1.06, 0.5);
    root.add(core);
    coreOrb = core;

    // 足元の赤い威圧オーラリング
    const aura = new THREE.Mesh(a.geoAuraRing, a.matCrimsonGlow);
    aura.rotation.x = Math.PI / 2;
    aura.scale.setScalar(1.25);
    aura.position.y = 0.08;
    root.add(aura);
    auraRing = aura;

    // 巨大な肩部ミサイルポッド（弾頭付き）
    for (const sx of [-0.66, 0.66]) {
      const pod = register(new THREE.Mesh(a.geoTankTurret, a.matObsidian), a.matObsidian);
      pod.scale.set(0.75, 0.95, 0.85);
      pod.position.set(sx, 1.32, 0);
      root.add(pod);
      for (const mx of [-0.1, 0.1]) {
        const cap = new THREE.Mesh(a.geoBarricadeLight, a.matOrangeArmor);
        cap.scale.setScalar(0.62);
        cap.position.set(sx + mx, 1.34, 0.25);
        root.add(cap);
      }
    }

    const lLeg = new THREE.Group();
    const rLeg = new THREE.Group();
    for (const lz of [-0.28, 0.28]) {
      const ll = register(new THREE.Mesh(a.geoEnemyLeg, a.matObsidian), a.matObsidian);
      ll.scale.set(1.25, 1.45, 1.25);
      ll.position.set(-0.52, 0.26, lz);
      lLeg.add(ll);
      const rl = register(new THREE.Mesh(a.geoEnemyLeg, a.matObsidian), a.matObsidian);
      rl.scale.set(1.25, 1.45, 1.25);
      rl.position.set(0.52, 0.26, lz);
      rLeg.add(rl);
    }
    root.add(lLeg, rLeg);
    leftLeg = lLeg;
    rightLeg = rLeg;
  } else if (kind === 'barrel') {
    // 赤い爆発ドラム缶（黄黒警戒帯＋上部点滅赤ビーコン）
    const body = register(new THREE.Mesh(a.geoBarrelBody, a.matBarrelRed), a.matBarrelRed);
    body.position.y = 0.56;
    root.add(body);
    for (const by of [0.28, 0.84]) {
      const band = register(new THREE.Mesh(a.geoBarrelBand, a.matYellowArmor), a.matYellowArmor);
      band.position.y = by;
      root.add(band);
    }
    const beaconMesh = new THREE.Mesh(a.geoBarricadeLight, a.matCrimsonGlow);
    beaconMesh.scale.setScalar(1.35);
    beaconMesh.position.y = 1.18;
    root.add(beaconMesh);
    beacon = beaconMesh;
  } else {
    // barricade
    const board = register(
      new THREE.Mesh(a.geoBarricadeBoard, a.matBarricadeYellow),
      a.matBarricadeYellow
    );
    board.position.y = 0.58;
    root.add(board);
    for (const lx of [-0.65, 0.65]) {
      const leg = register(new THREE.Mesh(a.geoBarricadeLeg, a.matObsidian), a.matObsidian);
      leg.position.set(lx, 0.38, 0);
      root.add(leg);
    }
    const warn = new THREE.Mesh(a.geoBarricadeLight, a.matRedAlert);
    warn.position.set(0, 1.05, 0);
    root.add(warn);
  }

  // 頭上ミニHPバー（被弾時のみ表示）
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, kind === 'mech' ? 1.95 : 1.48, 0);
  const bg = new THREE.Mesh(a.geoHpBarBg, a.matHpBg);
  const hpBarFill = new THREE.Mesh(a.geoHpBarFill, a.matHpFill);
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(bg, hpBarFill);
  hpBarGroup.visible = false;
  root.add(hpBarGroup);

  return {
    root,
    kind,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    rotors,
    shieldRing,
    turret,
    coreOrb,
    auraRing,
    beacon,
    flashTargets,
    hpBarGroup,
    hpBarFill,
  };
}

export interface SquadSoldierInstance {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bodyMesh: THREE.Mesh;
  headMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  gunMesh: THREE.Mesh;
}

export function buildSquadSoldierModel(a: SharedUnitAssets): SquadSoldierInstance {
  const root = new THREE.Group();

  const bodyMesh = new THREE.Mesh(a.geoSoldierBody, a.matSoldierBlue);
  bodyMesh.position.y = 0.48;
  root.add(bodyMesh);

  const headMesh = new THREE.Mesh(a.geoSoldierHead, a.matSoldierCyanHelm);
  headMesh.position.y = 0.88;
  root.add(headMesh);

  const visorMesh = new THREE.Mesh(a.geoSoldierVisor, a.matCyanVisor);
  visorMesh.rotation.y = Math.PI;
  visorMesh.position.set(0, 0.86, -0.04);
  root.add(visorMesh);

  const gunMesh = new THREE.Mesh(a.geoSoldierGun, a.matDarkMetal);
  gunMesh.position.set(0.24, 0.52, -0.28);
  root.add(gunMesh);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.28, 0);
  const lMesh = new THREE.Mesh(a.geoSoldierLeg, a.matDarkMetal);
  lMesh.position.y = -0.14;
  leftLeg.add(lMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.28, 0);
  const rMesh = new THREE.Mesh(a.geoSoldierLeg, a.matDarkMetal);
  rMesh.position.y = -0.14;
  rightLeg.add(rMesh);

  root.add(leftLeg, rightLeg);

  return { root, leftLeg, rightLeg, bodyMesh, headMesh, visorMesh, gunMesh };
}

/**
 * 遠景上空を巡回する大型ホバー輸送艇
 */
export function buildHoverCarrierModel(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = makeMat('#334155', { metalness: 0.6, roughness: 0.4 });
  const glowMat = makeMat('#38bdf8', { emissive: '#38bdf8', emissiveIntensity: 0.9 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 7.5), hullMat);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.4), hullMat);
  wingL.position.set(-2.6, 0.1, 0.5);
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.4), hullMat);
  wingR.position.set(2.6, 0.1, 0.5);
  const thrL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.5), glowMat);
  thrL.position.set(-2.6, 0, 1.75);
  const thrR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.5), glowMat);
  thrR.position.set(2.6, 0, 1.75);
  g.add(hull, wingL, wingR, thrL, thrR);
  return g;
}

/**
 * 全36種装備のプロシージャル3Dモデル（図鑑プレビュー＆実戦共用）
 */
export function buildEquipmentModel(equipmentId: string): THREE.Group {
  const def = EQUIPMENT_MAP[equipmentId];
  const group = new THREE.Group();
  const primary = makeMat(def?.accentColor ?? '#38bdf8', {
    metalness: 0.45,
    roughness: 0.3,
    emissive: def?.accentColor ?? '#38bdf8',
    emissiveIntensity: 0.25,
  });
  const secondary = makeMat(def?.secondaryColor ?? '#facc15', {
    metalness: 0.5,
    roughness: 0.35,
  });
  const dark = makeMat('#1e293b', { metalness: 0.55, roughness: 0.4 });
  const glow = makeMat(def?.accentColor ?? '#38bdf8', {
    emissive: def?.accentColor ?? '#38bdf8',
    emissiveIntensity: 1.05,
  });

  const shape = def?.modelShape ?? 'rifle';

  if (
    shape === 'rifle' ||
    shape === 'shotgun' ||
    shape === 'gatling' ||
    shape === 'railgun' ||
    shape === 'arcgun' ||
    shape === 'cannon' ||
    shape === 'twin' ||
    shape === 'pulse' ||
    shape === 'beam' ||
    shape === 'boomerang' ||
    shape === 'missile' ||
    shape === 'wave' ||
    shape === 'sniper' ||
    shape === 'flamer' ||
    shape === 'helix'
  ) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 1.48), dark);
    group.add(body);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 1.05), primary);
    shroud.position.set(0, 0.1, -0.1);
    group.add(shroud);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.9), secondary);
    topRail.position.set(0, 0.26, -0.05);
    group.add(topRail);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 10), dark);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.34, 0.05);
    group.add(scope);
    const energySlit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.55), glow);
    energySlit.position.set(0, 0.1, -0.25);
    group.add(energySlit);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.24), secondary);
    mag.position.set(0, -0.28, -0.1);
    mag.rotation.x = -0.18;
    group.add(mag);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.22), secondary);
    grip.position.set(0, -0.28, 0.38);
    grip.rotation.x = 0.25;
    group.add(grip);

    if (shape === 'gatling') {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 8), secondary);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, -0.9);
        group.add(barrel);
      }
    } else if (shape === 'railgun' || shape === 'beam') {
      for (const side of [-0.15, 0.15]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 1.48), glow);
        rail.position.set(side, 0.08, -0.8);
        group.add(rail);
      }
    } else if (shape === 'cannon') {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.2, 12), secondary);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.08, -0.65);
      group.add(tube);
    } else if (shape === 'twin' || shape === 'helix') {
      for (const side of [-0.36, 0.36]) {
        const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.05), glow);
        barrel.position.set(side, 0.05, -0.5);
        group.add(barrel);
      }
    } else if (shape === 'boomerang') {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.32), glow);
      fork.position.set(0, 0.1, -0.78);
      group.add(fork);
    } else if (shape === 'missile') {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.88), secondary);
      pod.position.set(0, 0.12, -0.42);
      group.add(pod);
    } else if (shape === 'wave') {
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.38, 12), glow);
      dish.rotation.x = Math.PI / 2;
      dish.position.set(0, 0.08, -0.78);
      group.add(dish);
    } else if (shape === 'sniper') {
      const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.65, 10), secondary);
      longBarrel.rotation.x = Math.PI / 2;
      longBarrel.position.set(0, 0.1, -1.15);
      group.add(longBarrel);
    } else if (shape === 'flamer') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.65, 10), secondary);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(0, -0.05, -0.45);
      const igniter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.45), glow);
      igniter.position.set(0, 0.08, -0.88);
      group.add(tank, igniter);
    } else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 10), glow);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.08, -0.92);
      group.add(barrel);
    }
    return group;
  }

  if (shape.startsWith('soldier_')) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.45), primary);
    body.position.y = 0.55;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), secondary);
    head.position.y = 1.12;
    group.add(head);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.1), glow);
    visor.position.set(0, 1.12, -0.25);
    group.add(visor);
    for (const side of [-0.16, 0.16]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.22), dark);
      leg.position.set(side, 0.15, 0);
      group.add(leg);
    }
    if (shape === 'soldier_heavy') {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.12), secondary);
      shield.position.set(-0.42, 0.65, -0.2);
      group.add(shield);
    }
    return group;
  }

  if (shape.startsWith('bullet_')) {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.95, 10), primary);
    core.rotation.x = Math.PI / 2;
    group.add(core);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 10), glow);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.68;
    group.add(tip);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.3), secondary);
    fin.position.z = 0.25;
    group.add(fin);
    return group;
  }

  if (shape.startsWith('sub_')) {
    const chassis = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), primary);
    group.add(chassis);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 20), glow);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    if (shape === 'sub_bits') {
      for (const side of [-0.65, 0.65]) {
        const bit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.65), secondary);
        bit.position.set(side, 0.1, -0.2);
        group.add(bit);
      }
    }
    return group;
  }

  if (shape.startsWith('armor_')) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.45), primary);
    group.add(plate);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glow);
    core.position.z = -0.24;
    group.add(core);
    for (const side of [-0.54, 0.54]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.5), secondary);
      pauldron.position.set(side, 0.28, 0);
      group.add(pauldron);
    }
    return group;
  }

  // summon_*
  if (shape === 'summon_dog') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 1.05), primary);
    body.position.y = 0.45;
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.42), secondary);
    head.position.set(0, 0.72, -0.58);
    group.add(head);
    for (const lx of [-0.22, 0.22]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.14), dark);
        leg.position.set(lx, 0.19, lz);
        group.add(leg);
      }
    }
  } else if (shape === 'summon_gunship' || shape === 'summon_wyvern') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 1.2), primary);
    group.add(body);
    for (const side of [-0.75, 0.75]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.48), glow);
      wing.position.set(side, 0.05, 0.1);
      wing.rotation.z = side < 0 ? 0.18 : -0.18;
      group.add(wing);
    }
  } else {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.7), primary);
    torso.position.y = 0.75;
    group.add(torso);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), glow);
    core.position.set(0, 0.8, -0.36);
    group.add(core);
    for (const side of [-0.62, 0.62]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.55), secondary);
      pod.position.set(side, 1.0, -0.05);
      group.add(pod);
    }
  }

  return group;
}

/**
 * 3固有ボス＋タイトル巨大赤メカ用プロシージャルモデル
 */
export function buildBossModel(bossId: BossId): {
  root: THREE.Group;
  leftPart: THREE.Group;
  rightPart: THREE.Group;
  core: THREE.Mesh;
} {
  const def = BOSS_DEFS[bossId];
  const root = new THREE.Group();

  const bodyMat = makeMat(def.bodyColor, { metalness: 0.45, roughness: 0.35 });
  const darkMat = makeMat(def.accentColor, { metalness: 0.55, roughness: 0.4 });
  const coreMat = makeMat(def.coreColor, {
    emissive: def.coreColor,
    emissiveIntensity: 1.2,
  });
  const shieldCoreMat = makeMat('#f97316', {
    emissive: '#fb923c',
    emissiveIntensity: 1.1,
  });

  // 胴体
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), bodyMat);
  hull.position.y = 1.8;
  hull.castShadow = true;
  root.add(hull);

  const topArmor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 2.2), darkMat);
  topArmor.position.y = 3.1;
  root.add(topArmor);

  // 中央単眼コア
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 16), coreMat);
  core.position.set(0, 2.0, 1.35);
  root.add(core);

  // 多脚／ホバー部位
  if (bossId === 'giant_claw') {
    for (const side of [-1, 1]) {
      for (const zOff of [-0.8, 0.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.38), darkMat);
        leg.position.set(side * 2.0, 0.7, zOff);
        leg.rotation.z = side * -0.45;
        root.add(leg);
      }
    }
  }

  // 左右破壊可能部位（シールドコア）
  const leftPart = new THREE.Group();
  leftPart.position.set(-2.55, 1.7, 1.1);
  const rightPart = new THREE.Group();
  rightPart.position.set(2.55, 1.7, 1.1);

  for (const [partGroup, sign] of [
    [leftPart, -1],
    [rightPart, 1],
  ] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 1.9), bodyMat);
    arm.castShadow = true;
    partGroup.add(arm);

    const pincer = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 1.3), darkMat);
    pincer.position.set(sign * 0.45, -0.1, 1.1);
    partGroup.add(pincer);

    const shieldNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), shieldCoreMat);
    shieldNode.position.set(0, 0.2, 1.05);
    partGroup.add(shieldNode);

    root.add(partGroup);
  }

  return { root, leftPart, rightPart, core };
}
