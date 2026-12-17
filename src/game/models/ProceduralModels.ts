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
 * 若武者（将軍初期）プロシージャルモデル：濃紺×金の具足・朱色陣羽織・太刀・火縄霊砲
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

  const navyMat = makeMat('#1e3a8a', { metalness: 0.42, roughness: 0.34 });
  const darkIronMat = makeMat('#0f172a', { metalness: 0.6, roughness: 0.38 });
  const goldMat = makeMat('#facc15', {
    metalness: 0.58,
    roughness: 0.25,
    emissive: '#854d0e',
    emissiveIntensity: 0.22,
  });
  const crimsonMat = makeMat('#dc2626', {
    metalness: 0.25,
    roughness: 0.52,
    emissive: '#7f1d1d',
    emissiveIntensity: 0.2,
  });
  const visorMat = makeMat('#38bdf8', {
    emissive: '#38bdf8',
    emissiveIntensity: 1.0,
  });
  const skinMat = makeMat('#fde68a', { roughness: 0.6 });
  const bladeMat = makeMat('#e2e8f0', { metalness: 0.85, roughness: 0.18 });

  // 左右脚（脛当て・草鞋具足）
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.38, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.38, 0);

  for (const legGroup of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.26), darkIronMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.14, 0.28), navyMat);
    shin.position.set(0, -0.22, -0.02);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.35), goldMat);
    boot.position.set(0, -0.32, -0.04);
    legGroup.add(thigh, shin, boot);
    root.add(legGroup);
  }

  // 胴体（具足胴丸＋朱色の陣羽織）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.54, 0.42), navyMat);
  torso.position.set(0, 0.24, 0);
  torso.castShadow = true;
  upperBody.add(torso);

  // 朱色の陣羽織（背面＆両肩掛け）
  const jinbaoriBack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.52, 0.1), crimsonMat);
  jinbaoriBack.position.set(0, 0.25, 0.23);
  upperBody.add(jinbaoriBack);

  const chestLacing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.45), goldMat);
  chestLacing.position.set(0, 0.32, 0);
  upperBody.add(chestLacing);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.46), goldMat);
  belt.position.set(0, 0.01, 0);
  upperBody.add(belt);

  // 腰の太刀（左腰に帯刀）
  const katanaScabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.05, 8), darkIronMat);
  katanaScabbard.rotation.x = Math.PI / 2 - 0.35;
  katanaScabbard.rotation.z = 0.18;
  katanaScabbard.position.set(-0.38, 0.08, 0.15);
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), goldMat);
  tsuba.rotation.x = Math.PI / 2 - 0.35;
  tsuba.position.set(-0.33, 0.22, -0.22);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), bladeMat);
  hilt.rotation.x = Math.PI / 2 - 0.35;
  hilt.position.set(-0.31, 0.27, -0.32);
  upperBody.add(katanaScabbard, tsuba, hilt);

  // 左右腕＋籠手＋袖鎧
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.44, 0.42, 0);
  leftArm.rotation.set(-0.68, 0, 0.22);
  const leftShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.36), crimsonMat);
  leftShoulder.castShadow = true;
  const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.38), goldMat);
  leftRim.position.y = 0.11;
  const leftForearm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.22), darkIronMat);
  leftForearm.position.set(0.06, -0.2, -0.1);
  leftArm.add(leftShoulder, leftRim, leftForearm);
  upperBody.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 0.42, 0);
  rightArm.rotation.set(-0.78, 0, 0);
  const rightShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.36), crimsonMat);
  rightShoulder.castShadow = true;
  const rightRim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.38), goldMat);
  rightRim.position.y = 0.11;
  const rightForearm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.22), darkIronMat);
  rightForearm.position.set(0, -0.2, -0.1);
  rightArm.add(rightShoulder, rightRim, rightForearm);
  upperBody.add(rightArm);

  // 頭部：若武者（鉢金兜＋吹返し＋凛とした水色眼差し）
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.84, 0);

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.44), darkIronMat);
  face.position.set(0, -0.04, -0.02);
  headGroup.add(face);

  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.08), visorMat);
  eyes.position.set(0, -0.02, -0.24);
  headGroup.add(eyes);

  const kabutoDome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), navyMat);
  kabutoDome.scale.set(1.06, 0.85, 1.06);
  kabutoDome.position.set(0, 0.08, 0);
  kabutoDome.castShadow = true;
  headGroup.add(kabutoDome);

  // 錣（しころ・兜の首守り）
  const shikoro = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.48, 0.22, 12, 1, false, -Math.PI * 0.72, Math.PI * 1.44),
    darkIronMat
  );
  shikoro.position.set(0, 0.02, 0.06);
  headGroup.add(shikoro);

  const hachimaki = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.48), goldMat);
  hachimaki.position.set(0, 0.14, -0.01);
  headGroup.add(hachimaki);

  // 若武者の小さな前立（三日月紋）
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), goldMat);
  crest.position.set(0, 0.28, -0.32);
  headGroup.add(crest);
  void skinMat;
  upperBody.add(headGroup);

  // たなびく朱色の陣羽織尾（scarf）
  const scarf = new THREE.Group();
  scarf.position.set(0, 0.46, 0.26);
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.52), crimsonMat);
  s1.position.set(-0.08, 0.02, 0.24);
  s1.rotation.y = -0.25;
  s1.rotation.x = 0.14;
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.46), goldMat);
  s2.position.set(-0.18, 0.06, 0.46);
  s2.rotation.y = -0.45;
  s2.rotation.x = 0.2;
  scarf.add(s1, s2);
  upperBody.add(scarf);

  // 右手火縄霊砲（リコイルグループ）
  const weaponRecoilGroup = new THREE.Group();
  weaponRecoilGroup.position.set(0.36, 0.42, -0.32);
  const weaponAnchor = new THREE.Group();
  const gun = buildEquipmentModel('primary_blue_falcon');
  gun.scale.setScalar(0.82);
  weaponAnchor.add(gun);
  weaponRecoilGroup.add(weaponAnchor);
  upperBody.add(weaponRecoilGroup);

  // 金色の星型マズルフラッシュ
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0.36, 0.46, -1.1);
  const flashMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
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

  const heavyArmorGroup = new THREE.Group();
  for (const side of [-0.56, 0.56]) {
    const bigPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.48), goldMat);
    bigPauldron.position.set(side, 0.48, 0);
    bigPauldron.rotation.z = side < 0 ? 0.24 : -0.24;
    heavyArmorGroup.add(bigPauldron);
  }
  heavyArmorGroup.visible = false;
  upperBody.add(heavyArmorGroup);

  const evoTier1 = new THREE.Group();
  evoTier1.visible = false;
  const evoTier2 = new THREE.Group();
  evoTier2.visible = false;
  const evoTier3 = new THREE.Group();
  evoTier3.visible = false;
  upperBody.add(evoTier1, evoTier2, evoTier3);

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
  geoSoldierHead: THREE.ConeGeometry;
  geoSoldierVisor: THREE.SphereGeometry;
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
    geoSoldierHead: new THREE.ConeGeometry(0.35, 0.18, 12),
    geoSoldierVisor: new THREE.SphereGeometry(0.18, 10, 8),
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
    matSoldierBlue: makeMat('#1e3a8a', { metalness: 0.35, roughness: 0.38 }),
    matSoldierCyanHelm: makeMat('#0ea5e9', {
      metalness: 0.38,
      roughness: 0.3,
      emissive: '#0284c7',
      emissiveIntensity: 0.25,
    }),
    matSoldierGold: makeMat('#dc2626', {
      metalness: 0.45,
      roughness: 0.28,
      emissive: '#991b1b',
      emissiveIntensity: 0.35,
    }),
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
    // 赤鬼・骸骨足軽／鬼大将（赤い体躯＋金角2本＋黒虎柄鎧）
    const skinMat =
      kind === 'shadow'
        ? a.matShadowArmor
        : kind === 'miniboss'
          ? a.matMechDarkRed
          : a.matRedArmor;
    const armorMat = kind === 'shadow' ? a.matShadowArmor : a.matObsidian;
    const glowMat = kind === 'shadow' ? a.matCyanVisor : a.matYellowVisor;

    const torso = register(new THREE.Mesh(a.geoEnemyTorso, skinMat), skinMat);
    torso.position.y = 0.58;
    root.add(torso);

    // 虎柄の黒腰鎧＋金牙/紋
    const armorChest = register(new THREE.Mesh(a.geoEnemyArm, armorMat), armorMat);
    armorChest.scale.set(2.3, 0.72, 1.15);
    armorChest.position.set(0, 0.5, 0.14);
    root.add(armorChest);

    const oniCore = new THREE.Mesh(a.geoCoreOrb, kind === 'shadow' ? a.matCyanVisor : a.matOrangeArmor);
    oniCore.scale.setScalar(0.4);
    oniCore.position.set(0, 0.68, 0.27);
    root.add(oniCore);
    coreOrb = oniCore;

    // 鬼面頭部＋金色の角2本＋光る眼
    const head = register(new THREE.Mesh(a.geoSphereHead, skinMat), skinMat);
    head.scale.set(0.95, 0.88, 1.05);
    head.position.set(0, 1.02, 0);
    root.add(head);

    for (const side of [-0.14, 0.14]) {
      const horn = new THREE.Mesh(a.geoJetCone, a.matYellowArmor);
      horn.scale.set(0.85, 1.1, 0.85);
      horn.position.set(side, 1.32, 0.08);
      horn.rotation.z = side < 0 ? 0.28 : -0.28;
      root.add(horn);
    }

    const visor = new THREE.Mesh(a.geoEnemyVisor, glowMat);
    visor.scale.set(1.12, 0.62, 1.0);
    visor.position.set(0, 1.01, 0.27);
    root.add(visor);

    const lLeg = new THREE.Group();
    lLeg.position.set(-0.17, 0.34, 0);
    lLeg.add(register(new THREE.Mesh(a.geoEnemyLeg, armorMat), armorMat));
    lLeg.children[0].position.y = -0.17;
    const rLeg = new THREE.Group();
    rLeg.position.set(0.17, 0.34, 0);
    rLeg.add(register(new THREE.Mesh(a.geoEnemyLeg, armorMat), armorMat));
    rLeg.children[0].position.y = -0.17;
    root.add(lLeg, rLeg);
    leftLeg = lLeg;
    rightLeg = rLeg;

    const lArm = new THREE.Group();
    lArm.position.set(-0.4, 0.75, 0);
    const lSh = register(new THREE.Mesh(a.geoEnemyShoulder, armorMat), armorMat);
    lSh.scale.set(1.25, 1.0, 1.25);
    const lFore = register(new THREE.Mesh(a.geoEnemyArm, skinMat), skinMat);
    lFore.position.y = -0.22;
    lArm.add(lSh, lFore);

    const rArm = new THREE.Group();
    rArm.position.set(0.4, 0.75, 0);
    const rSh = register(new THREE.Mesh(a.geoEnemyShoulder, armorMat), armorMat);
    rSh.scale.set(1.25, 1.0, 1.25);
    // 右手に鬼の金棒
    const kanabo = register(new THREE.Mesh(a.geoTankBarrel, a.matDarkMetal), a.matDarkMetal);
    kanabo.position.set(0, -0.35, 0.28);
    kanabo.rotation.x = 0.85;
    rArm.add(rSh, kanabo);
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
    // 紫の土蜘蛛（クモ型妖怪）
    const carapace = register(new THREE.Mesh(a.geoSpiderBody, a.matPurpleArmor), a.matPurpleArmor);
    carapace.scale.set(1.18, 0.72, 1.3);
    carapace.position.set(0, 0.44, 0.05);
    root.add(carapace);

    const abdomen = new THREE.Mesh(a.geoCoreOrb, a.matPurpleGlow);
    abdomen.scale.set(1.15, 0.92, 1.25);
    abdomen.position.set(0, 0.5, -0.36);
    root.add(abdomen);
    coreOrb = abdomen;

    for (const [ex, ey, ez] of [
      [-0.17, 0.46, 0.42],
      [0, 0.52, 0.46],
      [0.17, 0.46, 0.42],
    ] as const) {
      const eye = new THREE.Mesh(a.geoBarricadeLight, a.matCrimsonGlow);
      eye.scale.setScalar(0.5);
      eye.position.set(ex, ey, ez);
      root.add(eye);
    }

    const lLeg = new THREE.Group();
    const rLeg = new THREE.Group();
    for (const [lz, yaw] of [
      [-0.22, -0.32],
      [0, 0],
      [0.22, 0.32],
    ] as const) {
      const ll = register(new THREE.Mesh(a.geoSpiderLeg, a.matSpiderDark), a.matSpiderDark);
      ll.position.set(-0.48, 0.25, lz);
      ll.rotation.set(0, yaw, 0.58);
      lLeg.add(ll);
      const rl = register(new THREE.Mesh(a.geoSpiderLeg, a.matSpiderDark), a.matSpiderDark);
      rl.position.set(0.48, 0.25, lz);
      rl.rotation.set(0, -yaw, -0.58);
      rLeg.add(rl);
    }
    root.add(lLeg, rLeg);
    leftLeg = lLeg;
    rightLeg = rLeg;
  } else if (kind === 'tank') {
    // 大盾を構えた大鬼武者（エリート）
    const body = register(new THREE.Mesh(a.geoTankHull, a.matRedArmor), a.matRedArmor);
    body.scale.set(0.85, 1.35, 0.72);
    body.position.y = 0.72;
    root.add(body);

    // 前面に構えた巨大な鬼面大盾
    const greatShield = register(new THREE.Mesh(a.geoBarricadeBoard, a.matObsidian), a.matObsidian);
    greatShield.scale.set(0.88, 1.45, 1.1);
    greatShield.position.set(0, 0.72, 0.52);
    root.add(greatShield);

    const shieldEmblem = new THREE.Mesh(a.geoCoreOrb, a.matYellowArmor);
    shieldEmblem.scale.set(0.85, 0.85, 0.45);
    shieldEmblem.position.set(0, 0.76, 0.66);
    root.add(shieldEmblem);
    coreOrb = shieldEmblem;

    // 兜＋大角
    const helm = register(new THREE.Mesh(a.geoSphereHead, a.matObsidian), a.matObsidian);
    helm.scale.set(1.1, 0.95, 1.1);
    helm.position.set(0, 1.42, 0);
    root.add(helm);
    for (const side of [-0.26, 0.26]) {
      const horn = new THREE.Mesh(a.geoJetCone, a.matYellowArmor);
      horn.scale.set(1.2, 1.5, 1.2);
      horn.position.set(side, 1.72, 0.12);
      horn.rotation.z = side < 0 ? 0.42 : -0.42;
      root.add(horn);
    }
    turret = greatShield;
  } else if (kind === 'drone') {
    // 提灯お化け／妖弓兵（赤白発光提灯＋一つ目＋妖炎）
    const lantern = register(new THREE.Mesh(a.geoBarrelBody, a.matRedArmor), a.matRedArmor);
    lantern.scale.set(0.92, 0.75, 0.92);
    lantern.position.y = 0.46;
    root.add(lantern);

    for (const capY of [0.1, 0.82]) {
      const cap = register(new THREE.Mesh(a.geoBarrelBand, a.matObsidian), a.matObsidian);
      cap.scale.set(0.85, 0.65, 0.85);
      cap.position.y = capY;
      root.add(cap);
    }

    const eye = new THREE.Mesh(a.geoCoreOrb, a.matYellowVisor);
    eye.scale.set(0.95, 0.72, 0.45);
    eye.position.set(0, 0.48, 0.34);
    root.add(eye);
    coreOrb = eye;

    const scanCone = new THREE.Mesh(a.geoScanCone, a.matScanLaser);
    scanCone.position.set(0, -0.78, 0.2);
    root.add(scanCone);

    rotors = [];
    for (const rx of [-0.48, 0.48]) {
      const bow = new THREE.Mesh(a.geoDroneRotor, a.matOrangeArmor);
      bow.rotation.x = Math.PI / 2;
      bow.position.set(rx, 0.5, 0);
      root.add(bow);
      rotors.push(bow);
    }
  } else if (kind === 'supply_box') {
    // 青い紋の付いた金色の兵糧箱（破壊で体力/鎧補強）
    const box = register(new THREE.Mesh(a.geoTankHull, a.matYellowArmor), a.matYellowArmor);
    box.scale.set(1.05, 1.45, 0.95);
    box.position.y = 0.45;
    root.add(box);

    const emblem = new THREE.Mesh(a.geoEnemyVisor, a.matCyanVisor);
    emblem.scale.set(1.2, 2.8, 1.2);
    emblem.position.set(0, 0.46, 0.54);
    root.add(emblem);
    coreOrb = emblem;

    const aura = new THREE.Mesh(a.geoAuraRing, a.matCyanVisor);
    aura.rotation.x = Math.PI / 2;
    aura.scale.setScalar(0.92);
    aura.position.y = 0.08;
    root.add(aura);
    auraRing = aura;
  } else if (kind === 'golden_drone') {
    // 黄金の宝船ドローン
    const body = register(new THREE.Mesh(a.geoDroneBody, a.matYellowArmor), a.matYellowArmor);
    body.scale.set(1.3, 1.1, 1.35);
    body.position.y = 0.42;
    root.add(body);

    const sail = register(new THREE.Mesh(a.geoBarricadeBoard, a.matYellowVisor), a.matYellowVisor);
    sail.scale.set(0.6, 1.0, 0.3);
    sail.position.set(0, 0.85, 0);
    root.add(sail);

    const core = new THREE.Mesh(a.geoCoreOrb, a.matOrangeArmor);
    core.scale.setScalar(1.05);
    core.position.set(0, 0.48, 0);
    root.add(core);
    coreOrb = core;

    const aura = new THREE.Mesh(a.geoShieldRing, a.matYellowVisor);
    aura.rotation.x = Math.PI / 2;
    aura.position.set(0, 0.45, 0);
    root.add(aura);
    auraRing = aura;

    rotors = [];
    for (const rx of [-0.62, 0.62]) {
      const r = new THREE.Mesh(a.geoDroneRotor, a.matYellowVisor);
      r.rotation.x = Math.PI / 2;
      r.position.set(rx, 0.62, 0);
      root.add(r);
      rotors.push(r);
    }
  } else if (kind === 'mech') {
    // 巨大赤鎧の大鬼武者
    const torso = register(new THREE.Mesh(a.geoTankHull, a.matMechDarkRed), a.matMechDarkRed);
    torso.scale.set(1.15, 1.6, 0.92);
    torso.position.y = 0.96;
    root.add(torso);

    const core = new THREE.Mesh(a.geoCoreOrb, a.matCrimsonGlow);
    core.scale.setScalar(1.1);
    core.position.set(0, 1.06, 0.5);
    root.add(core);
    coreOrb = core;

    const aura = new THREE.Mesh(a.geoAuraRing, a.matCrimsonGlow);
    aura.rotation.x = Math.PI / 2;
    aura.scale.setScalar(1.25);
    aura.position.y = 0.08;
    root.add(aura);
    auraRing = aura;

    for (const sx of [-0.66, 0.66]) {
      const pod = register(new THREE.Mesh(a.geoTankTurret, a.matObsidian), a.matObsidian);
      pod.scale.set(0.75, 0.95, 0.85);
      pod.position.set(sx, 1.32, 0);
      root.add(pod);
      const horn = new THREE.Mesh(a.geoJetCone, a.matYellowArmor);
      horn.scale.set(1.3, 1.6, 1.3);
      horn.position.set(sx * 0.55, 1.85, 0.15);
      horn.rotation.z = sx < 0 ? 0.35 : -0.35;
      root.add(horn);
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
    // 赤い火薬樽（朱塗り木樽＋黒鉄帯＋導火線火花）
    const body = register(new THREE.Mesh(a.geoBarrelBody, a.matBarrelRed), a.matBarrelRed);
    body.position.y = 0.56;
    root.add(body);
    for (const by of [0.28, 0.84]) {
      const band = register(new THREE.Mesh(a.geoBarrelBand, a.matObsidian), a.matObsidian);
      band.position.y = by;
      root.add(band);
    }
    const beaconMesh = new THREE.Mesh(a.geoBarricadeLight, a.matYellowVisor);
    beaconMesh.scale.setScalar(1.35);
    beaconMesh.position.y = 1.18;
    root.add(beaconMesh);
    beacon = beaconMesh;
  } else {
    // barricade: 中央で回転する丸太障害物（木丸太＋鉄輪＋回転用にcoreOrbへ紐づけ）
    const logGroup = new THREE.Group();
    logGroup.position.y = 0.52;
    const logMat = makeMat('#78350f', { roughness: 0.72 });
    const logMesh = register(new THREE.Mesh(a.geoBarrelBody, logMat), logMat);
    logMesh.rotation.z = Math.PI / 2;
    logMesh.scale.set(1.12, 2.05, 1.12);
    logGroup.add(logMesh);
    for (const bx of [-0.65, 0.65]) {
      const ring = register(new THREE.Mesh(a.geoBarrelBand, a.matObsidian), a.matObsidian);
      ring.rotation.z = Math.PI / 2;
      ring.scale.set(1.15, 0.75, 1.15);
      ring.position.x = bx;
      logGroup.add(ring);
    }
    for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const spike = new THREE.Mesh(a.geoJetCone, a.matYellowArmor);
      spike.position.set(0, Math.cos(ang) * 0.52, Math.sin(ang) * 0.52);
      spike.rotation.x = ang;
      logGroup.add(spike);
    }
    root.add(logGroup);
    coreOrb = logGroup;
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

  // 陣笠（円錐形の和風笠）＋頭部
  const headMesh = new THREE.Mesh(a.geoSoldierHead, a.matSoldierCyanHelm);
  headMesh.position.y = 0.94;
  root.add(headMesh);

  const visorMesh = new THREE.Mesh(a.geoSoldierVisor, a.matDarkMetal);
  visorMesh.position.set(0, 0.81, 0);
  root.add(visorMesh);

  const gunMesh = new THREE.Mesh(a.geoSoldierGun, a.matYellowArmor);
  gunMesh.scale.set(0.75, 0.75, 1.05);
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
 * 3固有和風ボス（大絡繰・土蜘蛛 / 炎の大鬼大将 / 蒼天・大天狗絡繰）プロシージャルモデル
 */
export function buildBossModel(bossId: BossId): {
  root: THREE.Group;
  leftPart: THREE.Group;
  rightPart: THREE.Group;
  core: THREE.Mesh;
} {
  const def = BOSS_DEFS[bossId];
  const root = new THREE.Group();

  const bodyMat = makeMat(def.bodyColor, { metalness: 0.25, roughness: 0.52 });
  const darkMat = makeMat(def.accentColor, { metalness: 0.35, roughness: 0.5 });
  const goldMat = makeMat('#facc15', { metalness: 0.65, roughness: 0.25 });
  const coreMat = makeMat(def.coreColor, {
    emissive: def.coreColor,
    emissiveIntensity: 1.35,
  });
  const shieldCoreMat = makeMat('#38bdf8', {
    emissive: '#0284c7',
    emissiveIntensity: 1.15,
  });

  // 胴体（漆黒×朱の大絡繰胴）
  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), bodyMat);
  hull.position.y = 1.85;
  hull.castShadow = true;
  root.add(hull);

  // 大兜風の天蓋装甲＋金の鍬形角
  const topArmor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 2.3), darkMat);
  topArmor.position.y = 3.2;
  root.add(topArmor);
  for (const side of [-1, 1] as const) {
    const horn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.45, 0.24), goldMat);
    horn.position.set(side * 1.15, 4.05, 0.6);
    horn.rotation.z = side * -0.45;
    root.add(horn);
  }

  // 中央妖眼・炉心コア
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 16), coreMat);
  core.position.set(0, 2.05, 1.38);
  root.add(core);

  // 大絡繰・土蜘蛛の6本絡繰大脚 ／ 大天狗翼
  if (bossId === 'giant_claw') {
    for (const side of [-1, 1]) {
      for (const zOff of [-0.9, 0.3, 1.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.36, 0.4), darkMat);
        leg.position.set(side * 2.15, 0.75, zOff);
        leg.rotation.z = side * -0.48;
        root.add(leg);
      }
    }
  } else if (bossId === 'azure_valkyrie') {
    for (const side of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.25), darkMat);
      wing.position.set(side * 2.6, 2.8, -0.4);
      wing.rotation.z = side * 0.22;
      root.add(wing);
    }
  }

  // 左右破壊可能部位（結界盾を構えた大腕）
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

    const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 0.32), darkMat);
    shieldPlate.position.set(sign * 0.15, 0, 1.05);
    partGroup.add(shieldPlate);

    const shieldFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 0.36), goldMat);
    shieldFrame.position.set(sign * 0.15, 0.75, 1.06);
    partGroup.add(shieldFrame);

    const shieldNode = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), shieldCoreMat);
    shieldNode.position.set(sign * 0.15, 0.05, 1.25);
    partGroup.add(shieldNode);

    root.add(partGroup);
  }

  return { root, leftPart, rightPart, core };
}
