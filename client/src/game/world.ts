import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Scene,
} from 'three';
import type { BufferGeometry, Material, Texture } from 'three';
import { createSeededRng, type SeededRng } from '../engine/rng';
import { createBuildingTexture, createRoadTexture, createSignTexture } from './textures';
import type { QualityTier } from './types';

export type RegionId = 'start' | 'suburbs' | 'wellesley' | 'newton' | 'boston';

export interface RegionPalette {
  id: RegionId;
  name: string;
  startMile: number;
  sky: string;
  fog: string;
  sun: string;
  ground: string;
  sidewalk: string;
  curb: string;
  buildings: string[];
  tree: string;
  crowd: string[];
  accent: string;
}

export const REGIONS: RegionPalette[] = [
  {
    id: 'start',
    name: 'Hopkinton-ish',
    startMile: 0,
    sky: '#8fb8d9',
    fog: '#dbe6ee',
    sun: '#ffe8cf',
    ground: '#7d8874',
    sidewalk: '#b8b2a5',
    curb: '#8d8a80',
    buildings: ['#ded7c8', '#cbb9a5', '#b3bba8', '#e6e1d6', '#c6b6a1'],
    tree: '#6f8f5f',
    crowd: ['#e2e8f0', '#dbeafe', '#fef3c7', '#fde2e2', '#c7d2fe', '#fc4c02'],
    accent: '#fc4c02',
  },
  {
    id: 'suburbs',
    name: 'Framingham-ish',
    startMile: 6,
    sky: '#9cc2d9',
    fog: '#d9e3e6',
    sun: '#ffe4c4',
    ground: '#71816a',
    sidewalk: '#b4aea2',
    curb: '#87857b',
    buildings: ['#d9cfbf', '#bac1ae', '#c9b49b', '#a5afa5', '#e1d9ca'],
    tree: '#557a4d',
    crowd: ['#e2e8f0', '#cbd5e1', '#fde68a', '#bfdbfe', '#fecaca', '#fc4c02'],
    accent: '#fc4c02',
  },
  {
    id: 'wellesley',
    name: 'Wellesley-ish',
    startMile: 12,
    sky: '#e9c9cf',
    fog: '#f0dfe1',
    sun: '#ffe2d6',
    ground: '#7b8a6c',
    sidewalk: '#c2b3b3',
    curb: '#9a8b8b',
    buildings: ['#f3dfe2', '#f7eef0', '#e8c9d0', '#e7e2d8', '#f0d6da'],
    tree: '#6f8f5f',
    crowd: ['#f9a8d4', '#fbcfe8', '#ffffff', '#fecdd3', '#e9d5ff', '#fc4c02'],
    accent: '#e0457b',
  },
  {
    id: 'newton',
    name: 'Newton-ish',
    startMile: 16,
    sky: '#a9bfd4',
    fog: '#d7dfe2',
    sun: '#ffd9a8',
    ground: '#7f7a5f',
    sidewalk: '#b2a99a',
    curb: '#8a8073',
    buildings: ['#c9c1b4', '#b7a898', '#a8b0b5', '#d8d2c4', '#bdb1a1'],
    tree: '#b46a2e',
    crowd: ['#e2e8f0', '#d6d3d1', '#fcd34d', '#bfdbfe', '#fca5a5', '#fc4c02'],
    accent: '#d97706',
  },
  {
    id: 'boston',
    name: 'Boston-ish',
    startMile: 21,
    sky: '#7f9fc0',
    fog: '#c9d4df',
    sun: '#ffd2ad',
    ground: '#666f72',
    sidewalk: '#a8a9a8',
    curb: '#777a7c',
    buildings: ['#8f9aa8', '#6f7c8c', '#a7a29a', '#5d6a7a', '#98a3ad'],
    tree: '#8a7a4d',
    crowd: ['#e2e8f0', '#f8fafc', '#fcd34d', '#93c5fd', '#fca5a5', '#fc4c02'],
    accent: '#fc4c02',
  },
];

export function paletteForMile(mile: number): RegionPalette {
  let palette = REGIONS[0];
  for (const region of REGIONS) {
    if (mile >= region.startMile) palette = region;
  }
  return palette;
}

const ROAD_WIDTH = 9.6;
const ROAD_LENGTH = 200;
const ROAD_TEXTURE_METRES = 12;
const CHUNK_COUNT = 8;
const CHUNK_LENGTH = 26;
const LOOP_LENGTH = CHUNK_COUNT * CHUNK_LENGTH;
const BUILDINGS_PER_CHUNK = 10;
const CROWD_PER_CHUNK = 12;
const TREES_PER_CHUNK = 6;
const LAMPS_PER_CHUNK = 2;
const BUILDING_TOTAL = BUILDINGS_PER_CHUNK * CHUNK_COUNT;
const CROWD_TOTAL = CROWD_PER_CHUNK * CHUNK_COUNT;
const TREE_TOTAL = TREES_PER_CHUNK * CHUNK_COUNT;
const LAMP_TOTAL = LAMPS_PER_CHUNK * CHUNK_COUNT;

const SKIN_TONES = ['#f2c9a0', '#e0b089', '#c98f65', '#8d5a3b', '#6b4226'];

interface LandmarkConfig {
  at: number;
  title: string;
  subtitle: string;
  accent: string;
}

const LANDMARKS: LandmarkConfig[] = [
  { at: 0, title: 'START // HOPKINTON-ISH', subtitle: 'WORST PARADE EVER', accent: '#FC4C02' },
  { at: 6, title: 'FRAMINGHAM-ISH', subtitle: 'TREE SHADE & BAD IDEAS', accent: '#FC4C02' },
  { at: 12, title: 'WELLESLEY SCREAM TUNNEL', subtitle: 'KISS ME — YOU LOOK FAST', accent: '#E0457B' },
  { at: 16, title: 'HEARTBREAK HILL', subtitle: 'THIS IS NOT A DRILL', accent: '#D97706' },
  { at: 21, title: 'CITGO-ISH', subtitle: 'BOSTON-ISH — KEEP MOVING', accent: '#FC4C02' },
  { at: 25.2, title: 'FINISH // 26.2', subtitle: 'PAIN IS TEMPORARY. THE PHOTO IS FOREVER.', accent: '#F8FAFC' },
];

interface BuildingData {
  chunk: number;
  x: number;
  localZ: number;
  width: number;
  height: number;
  depth: number;
  colorIndex: number;
  tone: number;
}

interface CrowdData {
  chunk: number;
  x: number;
  localZ: number;
  scale: number;
  colorIndex: number;
  skinIndex: number;
  phase: number;
}

interface TreeData {
  chunk: number;
  x: number;
  localZ: number;
  scale: number;
  tone: number;
}

interface LampData {
  chunk: number;
  x: number;
  localZ: number;
}

export class World {
  private readonly scene: Scene;
  private readonly seed: string;
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: Material[] = [];
  private readonly textures: Texture[] = [];

  private readonly roadTexture: Texture;
  private readonly roadMaterial: MeshLambertMaterial;
  private readonly groundMaterial: MeshLambertMaterial;
  private readonly sidewalkMaterial: MeshLambertMaterial;
  private readonly curbMaterial: MeshLambertMaterial;
  private readonly buildingMaterial: MeshLambertMaterial;
  private readonly treeLeafMaterial: MeshLambertMaterial;
  private readonly crowdBodyMaterial: MeshLambertMaterial;
  private readonly crowdHeadMaterial: MeshLambertMaterial;
  private readonly landmarkMaterial: MeshLambertMaterial;
  private readonly signMaterial: MeshBasicMaterial;

  private readonly buildings: InstancedMesh;
  private readonly treeTrunks: InstancedMesh;
  private readonly treeLeaves: InstancedMesh;
  private readonly crowdBodies: InstancedMesh;
  private readonly crowdHeads: InstancedMesh;
  private readonly lamps: InstancedMesh;
  private readonly landmark: Group;

  private readonly buildingData: BuildingData[] = new Array(BUILDING_TOTAL);
  private readonly crowdData: CrowdData[] = new Array(CROWD_TOTAL);
  private readonly treeData: TreeData[] = new Array(TREE_TOTAL);
  private readonly lampData: LampData[] = new Array(LAMP_TOTAL);

  private readonly chunkZ: number[] = [];
  private readonly dummy = new Object3D();
  private readonly tmpColor = new Color();

  private currentPalette = REGIONS[0];
  private signTexture: Texture | null = null;
  private shownLandmarks = new Set<number>();
  private recycleCount = 0;
  private visualElapsed = 0;
  private quality: QualityTier;

  constructor(scene: Scene, seed: string, quality: QualityTier) {
    this.scene = scene;
    this.seed = seed;
    this.quality = quality;

    this.roadTexture = createRoadTexture();
    this.roadTexture.repeat.set(1, ROAD_LENGTH / ROAD_TEXTURE_METRES);
    this.textures.push(this.roadTexture);
    this.roadMaterial = new MeshLambertMaterial({ map: this.roadTexture });
    this.materials.push(this.roadMaterial);

    const roadGeometry = new PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH);
    this.geometries.push(roadGeometry);
    const road = new Mesh(roadGeometry, this.roadMaterial);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.002, -ROAD_LENGTH / 2 + 10);
    scene.add(road);

    this.groundMaterial = new MeshLambertMaterial({ color: this.currentPalette.ground });
    this.materials.push(this.groundMaterial);
    const groundGeometry = new PlaneGeometry(420, 420);
    this.geometries.push(groundGeometry);
    const ground = new Mesh(groundGeometry, this.groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -80);
    scene.add(ground);

    this.sidewalkMaterial = new MeshLambertMaterial({ color: this.currentPalette.sidewalk });
    this.materials.push(this.sidewalkMaterial);
    const sidewalkGeometry = new BoxGeometry(1.7, 0.2, ROAD_LENGTH);
    this.geometries.push(sidewalkGeometry);
    for (const side of [-1, 1]) {
      const sidewalk = new Mesh(sidewalkGeometry, this.sidewalkMaterial);
      sidewalk.position.set(side * (ROAD_WIDTH / 2 + 0.85), 0.1, -ROAD_LENGTH / 2 + 10);
      scene.add(sidewalk);
    }

    this.curbMaterial = new MeshLambertMaterial({ color: this.currentPalette.curb });
    this.materials.push(this.curbMaterial);
    const curbGeometry = new BoxGeometry(0.2, 0.28, ROAD_LENGTH);
    this.geometries.push(curbGeometry);
    for (const side of [-1, 1]) {
      const curb = new Mesh(curbGeometry, this.curbMaterial);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.1), 0.14, -ROAD_LENGTH / 2 + 10);
      scene.add(curb);
    }

    const buildingTexture = createBuildingTexture();
    this.textures.push(buildingTexture);
    this.buildingMaterial = new MeshLambertMaterial({ map: buildingTexture });
    this.materials.push(this.buildingMaterial);
    const buildingGeometry = new BoxGeometry(1, 1, 1);
    this.geometries.push(buildingGeometry);
    this.buildings = new InstancedMesh(buildingGeometry, this.buildingMaterial, BUILDING_TOTAL);
    this.buildings.instanceMatrix.setUsage(DynamicDrawUsage);
    this.buildings.frustumCulled = false;
    scene.add(this.buildings);

    const trunkGeometry = new CylinderGeometry(0.13, 0.2, 1.2, 5);
    this.geometries.push(trunkGeometry);
    const trunkMaterial = new MeshLambertMaterial({ color: 0x6b4f3a });
    this.materials.push(trunkMaterial);
    this.treeTrunks = new InstancedMesh(trunkGeometry, trunkMaterial, TREE_TOTAL);
    this.treeTrunks.instanceMatrix.setUsage(DynamicDrawUsage);
    this.treeTrunks.frustumCulled = false;
    scene.add(this.treeTrunks);

    const leafGeometry = new ConeGeometry(1.05, 2.4, 6);
    this.geometries.push(leafGeometry);
    this.treeLeafMaterial = new MeshLambertMaterial({ color: 0xffffff });
    this.materials.push(this.treeLeafMaterial);
    this.treeLeaves = new InstancedMesh(leafGeometry, this.treeLeafMaterial, TREE_TOTAL);
    this.treeLeaves.instanceMatrix.setUsage(DynamicDrawUsage);
    this.treeLeaves.frustumCulled = false;
    scene.add(this.treeLeaves);

    const crowdBodyGeometry = new BoxGeometry(0.36, 0.9, 0.28);
    this.geometries.push(crowdBodyGeometry);
    this.crowdBodyMaterial = new MeshLambertMaterial({ color: 0xffffff });
    this.materials.push(this.crowdBodyMaterial);
    this.crowdBodies = new InstancedMesh(crowdBodyGeometry, this.crowdBodyMaterial, CROWD_TOTAL);
    this.crowdBodies.instanceMatrix.setUsage(DynamicDrawUsage);
    this.crowdBodies.frustumCulled = false;
    scene.add(this.crowdBodies);

    const crowdHeadGeometry = new IcosahedronGeometry(0.18, 0);
    this.geometries.push(crowdHeadGeometry);
    this.crowdHeadMaterial = new MeshLambertMaterial({ color: 0xffffff });
    this.materials.push(this.crowdHeadMaterial);
    this.crowdHeads = new InstancedMesh(crowdHeadGeometry, this.crowdHeadMaterial, CROWD_TOTAL);
    this.crowdHeads.instanceMatrix.setUsage(DynamicDrawUsage);
    this.crowdHeads.frustumCulled = false;
    scene.add(this.crowdHeads);

    const lampGeometry = new CylinderGeometry(0.055, 0.075, 3.8, 5);
    this.geometries.push(lampGeometry);
    const lampMaterial = new MeshLambertMaterial({ color: 0x3b414a });
    this.materials.push(lampMaterial);
    this.lamps = new InstancedMesh(lampGeometry, lampMaterial, LAMP_TOTAL);
    this.lamps.instanceMatrix.setUsage(DynamicDrawUsage);
    this.lamps.frustumCulled = false;
    scene.add(this.lamps);

    const landmarkPostGeometry = new BoxGeometry(0.4, 5.4, 0.4);
    this.geometries.push(landmarkPostGeometry);
    const landmarkBarGeometry = new BoxGeometry(9.4, 0.5, 0.4);
    this.geometries.push(landmarkBarGeometry);
    this.landmarkMaterial = new MeshLambertMaterial({ color: 0x0f172a });
    this.materials.push(this.landmarkMaterial);
    this.signMaterial = new MeshBasicMaterial({ toneMapped: false });
    this.materials.push(this.signMaterial);

    this.landmark = new Group();
    const leftPost = new Mesh(landmarkPostGeometry, this.landmarkMaterial);
    leftPost.position.set(-4.5, 2.7, 0);
    this.landmark.add(leftPost);
    const rightPost = new Mesh(landmarkPostGeometry, this.landmarkMaterial);
    rightPost.position.set(4.5, 2.7, 0);
    this.landmark.add(rightPost);
    const crossbar = new Mesh(landmarkBarGeometry, this.landmarkMaterial);
    crossbar.position.set(0, 5.3, 0);
    this.landmark.add(crossbar);
    const signGeometry = new PlaneGeometry(8.4, 1.9);
    this.geometries.push(signGeometry);
    const sign = new Mesh(signGeometry, this.signMaterial);
    sign.position.set(0, 4.1, 0.24);
    this.landmark.add(sign);
    this.landmark.visible = false;
    this.landmark.position.set(0, 0, -58);
    scene.add(this.landmark);

    for (let chunk = 0; chunk < CHUNK_COUNT; chunk += 1) {
      this.chunkZ.push(-chunk * CHUNK_LENGTH);
      this.populateChunk(chunk, createSeededRng(`scenery:${this.seed}:${chunk}`));
    }

    this.applyPalette(this.currentPalette);
    this.setQuality(quality);
    this.updateInstances();
  }

  private populateChunk(chunk: number, rng: SeededRng): void {
    const palette = this.currentPalette;

    for (let index = 0; index < BUILDINGS_PER_CHUNK; index += 1) {
      const slot = chunk * BUILDINGS_PER_CHUNK + index;
      const side = rng.chance(0.5) ? -1 : 1;
      this.buildingData[slot] = {
        chunk,
        x: side * (7.4 + rng.next() * 4.8),
        localZ: -4 - rng.next() * (CHUNK_LENGTH - 8),
        width: 2.8 + rng.next() * 3.4,
        height: 4 + rng.next() * 12,
        depth: 5 + rng.next() * 8,
        colorIndex: rng.int(0, palette.buildings.length),
        tone: 0.86 + rng.next() * 0.22,
      };
    }

    for (let index = 0; index < CROWD_PER_CHUNK; index += 1) {
      const slot = chunk * CROWD_PER_CHUNK + index;
      const side = rng.chance(0.5) ? -1 : 1;
      this.crowdData[slot] = {
        chunk,
        x: side * (5.15 + rng.next()),
        localZ: -rng.next() * CHUNK_LENGTH,
        scale: 0.9 + rng.next() * 0.25,
        colorIndex: rng.int(0, palette.crowd.length),
        skinIndex: rng.int(0, SKIN_TONES.length),
        phase: rng.next() * Math.PI * 2,
      };
    }

    for (let index = 0; index < TREES_PER_CHUNK; index += 1) {
      const slot = chunk * TREES_PER_CHUNK + index;
      const side = rng.chance(0.5) ? -1 : 1;
      this.treeData[slot] = {
        chunk,
        x: side * (6.7 + rng.next() * 1.4),
        localZ: -rng.next() * CHUNK_LENGTH,
        scale: 0.85 + rng.next() * 0.55,
        tone: 0.86 + rng.next() * 0.26,
      };
    }

    for (let index = 0; index < LAMPS_PER_CHUNK; index += 1) {
      const slot = chunk * LAMPS_PER_CHUNK + index;
      const side = index === 0 ? -1 : 1;
      this.lampData[slot] = {
        chunk,
        x: side * 5.9,
        localZ: -5 - rng.next() * (CHUNK_LENGTH - 10),
      };
    }
  }

  applyPalette(palette: RegionPalette): void {
    this.currentPalette = palette;
    this.groundMaterial.color.set(palette.ground);
    this.sidewalkMaterial.color.set(palette.sidewalk);
    this.curbMaterial.color.set(palette.curb);

    for (let index = 0; index < BUILDING_TOTAL; index += 1) {
      const data = this.buildingData[index];
      const colors = palette.buildings;
      this.tmpColor
        .set(colors[data.colorIndex % colors.length])
        .multiplyScalar(data.tone);
      this.buildings.setColorAt(index, this.tmpColor);
    }
    if (this.buildings.instanceColor) this.buildings.instanceColor.needsUpdate = true;

    for (let index = 0; index < TREE_TOTAL; index += 1) {
      const data = this.treeData[index];
      this.tmpColor.set(palette.tree).multiplyScalar(data.tone);
      this.treeLeaves.setColorAt(index, this.tmpColor);
    }
    if (this.treeLeaves.instanceColor) this.treeLeaves.instanceColor.needsUpdate = true;

    for (let index = 0; index < CROWD_TOTAL; index += 1) {
      const data = this.crowdData[index];
      const colors = palette.crowd;
      this.tmpColor.set(colors[data.colorIndex % colors.length]);
      this.crowdBodies.setColorAt(index, this.tmpColor);
      this.tmpColor.set(SKIN_TONES[data.skinIndex % SKIN_TONES.length]);
      this.crowdHeads.setColorAt(index, this.tmpColor);
    }
    if (this.crowdBodies.instanceColor) this.crowdBodies.instanceColor.needsUpdate = true;
    if (this.crowdHeads.instanceColor) this.crowdHeads.instanceColor.needsUpdate = true;
  }

  setQuality(tier: QualityTier): void {
    this.quality = tier;
    const ratio = tier === 'high' ? 1 : tier === 'medium' ? 0.66 : 0.34;
    const count = Math.max(8, Math.floor(CROWD_TOTAL * ratio));
    this.crowdBodies.count = count;
    this.crowdHeads.count = count;
  }

  update(dt: number, scrollDistance: number, mile: number): void {
    this.visualElapsed += dt;

    this.roadTexture.offset.y =
      (this.roadTexture.offset.y + scrollDistance / ROAD_TEXTURE_METRES) % 1;

    for (let chunk = 0; chunk < CHUNK_COUNT; chunk += 1) {
      this.chunkZ[chunk] += scrollDistance;
      if (this.chunkZ[chunk] - CHUNK_LENGTH > 10) {
        this.chunkZ[chunk] -= LOOP_LENGTH;
        this.recycleCount += 1;
        this.populateChunk(
          chunk,
          createSeededRng(`scenery:${this.seed}:recycle:${this.recycleCount}`),
        );
        this.applyPalette(this.currentPalette);
      }
    }

    for (const config of LANDMARKS) {
      if (!this.shownLandmarks.has(config.at) && mile >= config.at) {
        this.shownLandmarks.add(config.at);
        this.showLandmark(config);
      }
    }

    if (this.landmark.visible) {
      this.landmark.position.z += scrollDistance;
      if (this.landmark.position.z > 2) this.landmark.visible = false;
    }

    this.updateInstances();
  }

  private showLandmark(config: LandmarkConfig): void {
    if (this.signTexture) this.signTexture.dispose();
    this.signTexture = createSignTexture(config.title, config.subtitle, config.accent);
    this.signMaterial.map = this.signTexture;
    this.signMaterial.needsUpdate = true;
    this.landmark.position.set(0, 0, -58);
    this.landmark.visible = true;
  }

  private updateInstances(): void {
    for (let index = 0; index < BUILDING_TOTAL; index += 1) {
      const data = this.buildingData[index];
      this.dummy.position.set(
        data.x,
        data.height / 2,
        this.chunkZ[data.chunk] + data.localZ,
      );
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(data.width, data.height, data.depth);
      this.dummy.updateMatrix();
      this.buildings.setMatrixAt(index, this.dummy.matrix);
    }
    this.buildings.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < TREE_TOTAL; index += 1) {
      const data = this.treeData[index];
      const z = this.chunkZ[data.chunk] + data.localZ;
      this.dummy.rotation.set(0, 0, 0);

      this.dummy.position.set(data.x, -0.04 + 0.6 * data.scale, z);
      this.dummy.scale.set(data.scale, data.scale, data.scale);
      this.dummy.updateMatrix();
      this.treeTrunks.setMatrixAt(index, this.dummy.matrix);

      this.dummy.position.set(data.x, -0.04 + 2.4 * data.scale, z);
      this.dummy.updateMatrix();
      this.treeLeaves.setMatrixAt(index, this.dummy.matrix);
    }
    this.treeTrunks.instanceMatrix.needsUpdate = true;
    this.treeLeaves.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < CROWD_TOTAL; index += 1) {
      const data = this.crowdData[index];
      const bob = Math.sin(this.visualElapsed * 3.2 + data.phase) * 0.045;
      const z = this.chunkZ[data.chunk] + data.localZ;
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(data.scale, data.scale, data.scale);

      this.dummy.position.set(data.x, 0.2 + 0.45 * data.scale + bob, z);
      this.dummy.updateMatrix();
      this.crowdBodies.setMatrixAt(index, this.dummy.matrix);

      this.dummy.position.set(data.x, 0.2 + 1.06 * data.scale + bob, z);
      this.dummy.updateMatrix();
      this.crowdHeads.setMatrixAt(index, this.dummy.matrix);
    }
    this.crowdBodies.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < LAMP_TOTAL; index += 1) {
      const data = this.lampData[index];
      this.dummy.position.set(data.x, 1.9, this.chunkZ[data.chunk] + data.localZ);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.lamps.setMatrixAt(index, this.dummy.matrix);
    }
    this.lamps.instanceMatrix.needsUpdate = true;
  }

  getQuality(): QualityTier {
    return this.quality;
  }

  dispose(): void {
    this.scene.remove(this.landmark);
    this.scene.remove(this.buildings);
    this.scene.remove(this.treeTrunks);
    this.scene.remove(this.treeLeaves);
    this.scene.remove(this.crowdBodies);
    this.scene.remove(this.crowdHeads);
    this.scene.remove(this.lamps);

    if (this.signTexture) this.signTexture.dispose();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.textures.forEach((texture) => texture.dispose());

    this.buildings.dispose();
    this.treeTrunks.dispose();
    this.treeLeaves.dispose();
    this.crowdBodies.dispose();
    this.crowdHeads.dispose();
    this.lamps.dispose();
  }
}
