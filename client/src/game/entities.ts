import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Scene,
  SphereGeometry,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import {
  LANE_CENTERS,
  type ObstacleSpawn,
  type PickupSpawn,
  type SegmentLayout,
} from './layout';
import type { QualityTier } from './types';

const VISIBLE_FAR = -130;
const VISIBLE_NEAR = 5;

export class TrackField {
  private readonly root = new Group();
  private readonly scene: Scene;
  private readonly layout: SegmentLayout;
  private readonly detailed: boolean;

  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: Material[] = [];
  private readonly materialCache = new Map<string, Material>();

  private readonly boxGeometry: BoxGeometry;
  private readonly coneGeometry: ConeGeometry;
  private readonly cylinderGeometry: CylinderGeometry;
  private readonly discGeometry: CircleGeometry;
  private readonly sphereGeometry: SphereGeometry;

  private readonly obstacleGroups = new Map<string, Group>();
  private readonly pickupGroups = new Map<string, Group>();
  private readonly hidden = new Set<string>();
  private portaGroup: Group | null = null;
  private photoGroup: Group | null = null;
  private elapsed = 0;

  constructor(scene: Scene, layout: SegmentLayout, quality: QualityTier) {
    this.scene = scene;
    this.layout = layout;
    this.detailed = quality !== 'low';

    this.boxGeometry = new BoxGeometry(1, 1, 1);
    this.coneGeometry = new ConeGeometry(0.5, 1, 7);
    this.cylinderGeometry = new CylinderGeometry(0.5, 0.5, 1, 10);
    this.discGeometry = new CircleGeometry(0.5, 18);
    this.sphereGeometry = new SphereGeometry(0.5, 8, 6);
    this.geometries.push(
      this.boxGeometry,
      this.coneGeometry,
      this.cylinderGeometry,
      this.discGeometry,
      this.sphereGeometry,
    );

    this.layout.obstacles.forEach((obstacle) => {
      const group = this.createObstacle(obstacle);
      this.obstacleGroups.set(obstacle.id, group);
      this.root.add(group);
    });

    this.layout.pickups.forEach((pickup) => {
      const group = this.createPickup(pickup);
      this.pickupGroups.set(pickup.id, group);
      this.root.add(group);
    });

    if (layout.portaT !== null) {
      this.portaGroup = this.createPorta();
      this.root.add(this.portaGroup);
    }

    if (layout.photoT !== null) {
      this.photoGroup = this.createPhotographer();
      this.root.add(this.photoGroup);
    }

    scene.add(this.root);
  }

  update(progress: number, dt: number): void {
    this.elapsed += dt;
    const span = this.layout.durationSec * this.layout.scrollSpeed;

    const positionEntity = (id: string, group: Group, t: number): void => {
      group.position.z = -(t - progress) * span;
      group.visible =
        !this.hidden.has(id) &&
        group.position.z < VISIBLE_NEAR &&
        group.position.z > VISIBLE_FAR;
    };

    this.layout.obstacles.forEach((obstacle) => {
      const group = this.obstacleGroups.get(obstacle.id);
      if (group) positionEntity(obstacle.id, group, obstacle.t);
    });

    this.layout.pickups.forEach((pickup, index) => {
      const group = this.pickupGroups.get(pickup.id);
      if (!group) return;
      positionEntity(pickup.id, group, pickup.t);
      group.position.y = Math.sin(this.elapsed * 4 + index) * 0.06;
      group.rotation.y = this.elapsed * 2.4;
    });

    if (this.portaGroup && this.layout.portaT !== null) {
      positionEntity('porta', this.portaGroup, this.layout.portaT);
    }

    if (this.layout.photoT !== null && this.photoGroup) {
      positionEntity('photo', this.photoGroup, this.layout.photoT);
    }
  }

  hideObstacle(id: string): void {
    this.hidden.add(id);
    const group = this.obstacleGroups.get(id);
    if (group) group.visible = false;
  }

  hidePickup(id: string): void {
    this.hidden.add(id);
    const group = this.pickupGroups.get(id);
    if (group) group.visible = false;
  }

  hidePorta(): void {
    this.hidden.add('porta');
    if (this.portaGroup) this.portaGroup.visible = false;
  }

  dispose(): void {
    this.scene.remove(this.root);
    this.root.removeFromParent();
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.materialCache.clear();
    this.obstacleGroups.clear();
    this.pickupGroups.clear();
    this.hidden.clear();
    this.portaGroup = null;
    this.photoGroup = null;
  }

  private createObstacle(obstacle: ObstacleSpawn): Group {
    const group = new Group();
    const centerX =
      obstacle.lanes.reduce<number>((sum, lane) => sum + LANE_CENTERS[lane], 0) /
      obstacle.lanes.length;
    group.position.x = centerX;

    switch (obstacle.kind) {
      case 'puddle': {
        const width = obstacle.lanes.length > 1 ? 4.4 : 2.2;
        const puddle = new Mesh(this.discGeometry, this.material('#3f6f92', 0.72));
        puddle.rotation.x = -Math.PI / 2;
        puddle.scale.set(width, 1.5, 1);
        puddle.position.y = 0.012;
        group.add(puddle);
        break;
      }
      case 'cone': {
        obstacle.lanes.forEach((lane) => {
          const cone = new Mesh(this.coneGeometry, this.material('#f97316'));
          cone.scale.set(0.56, 1.05, 0.56);
          cone.position.set(LANE_CENTERS[lane] - centerX, 0.52, 0);
          group.add(cone);
        });
        break;
      }
      case 'dog': {
        const body = new Mesh(this.boxGeometry, this.material('#8b5a2b'));
        body.scale.set(0.52, 0.38, 0.82);
        body.position.y = 0.43;
        group.add(body);
        const head = new Mesh(this.boxGeometry, this.material('#a16a35'));
        head.scale.set(0.3, 0.3, 0.3);
        head.position.set(0, 0.64, 0.36);
        group.add(head);
        break;
      }
      case 'pace': {
        const spread = obstacle.lanes.length > 1 ? 1.3 : 0;
        const shirts = ['#38bdf8', '#f472b6', '#facc15'];
        [-spread, 0, spread].forEach((offset, index) => {
          const body = new Mesh(this.boxGeometry, this.material(shirts[index]));
          body.scale.set(0.34, 0.72, 0.22);
          body.position.set(offset, 0.52, 0);
          group.add(body);
          if (this.detailed) {
            const head = new Mesh(this.sphereGeometry, this.material('#e0b089'));
            head.scale.setScalar(0.34);
            head.position.set(offset, 1.0, 0);
            group.add(head);
          }
        });
        break;
      }
      case 'banana': {
        const body = new Mesh(this.cylinderGeometry, this.material('#facc15'));
        body.scale.set(0.34, 0.95, 0.34);
        body.position.y = 0.58;
        group.add(body);
        const head = new Mesh(this.sphereGeometry, this.material('#fde047'));
        head.scale.setScalar(0.42);
        head.position.y = 1.18;
        group.add(head);
        break;
      }
      default:
        break;
    }

    return group;
  }

  private createPickup(pickup: PickupSpawn): Group {
    const group = new Group();
    group.position.x = LANE_CENTERS[pickup.lane];

    if (pickup.kind === 'water') {
      const cup = new Mesh(this.cylinderGeometry, this.material('#f8fafc'));
      cup.scale.set(0.36, 0.36, 0.36);
      cup.position.y = 0.62;
      group.add(cup);
      const band = new Mesh(this.cylinderGeometry, this.material('#0ea5e9'));
      band.scale.set(0.37, 0.1, 0.37);
      band.position.y = 0.58;
      group.add(band);
    } else {
      const packet = new Mesh(this.boxGeometry, this.material('#a3e635'));
      packet.scale.set(0.24, 0.32, 0.09);
      packet.position.y = 0.64;
      packet.rotation.z = 0.18;
      group.add(packet);
    }

    return group;
  }

  private createPorta(): Group {
    const group = new Group();
    group.position.x = LANE_CENTERS[2];

    const body = new Mesh(this.boxGeometry, this.material('#2563eb'));
    body.scale.set(1.5, 2.4, 1.5);
    body.position.y = 1.2;
    group.add(body);

    const door = new Mesh(this.boxGeometry, this.material('#e2e8f0'));
    door.scale.set(0.78, 1.9, 0.05);
    door.position.set(0, 1.1, 0.77);
    group.add(door);

    if (this.detailed) {
      const roof = new Mesh(this.boxGeometry, this.material('#dbeafe'));
      roof.scale.set(1.62, 0.08, 1.62);
      roof.position.y = 2.42;
      group.add(roof);
    }

    return group;
  }

  private createPhotographer(): Group {
    const group = new Group();
    group.name = 'photographer';
    group.position.x = 6.15;

    const tripod = new Mesh(this.cylinderGeometry, this.material('#334155'));
    tripod.scale.set(0.08, 1.2, 0.08);
    tripod.position.y = 0.8;
    group.add(tripod);

    const camera = new Mesh(this.boxGeometry, this.material('#0f172a'));
    camera.scale.set(0.3, 0.2, 0.26);
    camera.position.y = 1.5;
    group.add(camera);

    if (this.detailed) {
      const flash = new Mesh(this.boxGeometry, this.material('#f8fafc'));
      flash.scale.set(0.16, 0.1, 0.06);
      flash.position.set(0, 1.62, 0.14);
      group.add(flash);
    }

    return group;
  }

  private material(color: string, opacity?: number): Material {
    const key = opacity === undefined ? color : `${color}:${opacity}`;
    const cached = this.materialCache.get(key);
    if (cached) return cached;
    const material =
      opacity === undefined
        ? new MeshLambertMaterial({ color })
        : new MeshBasicMaterial({
            color,
            transparent: true,
            opacity,
            depthWrite: false,
          });
    this.materialCache.set(key, material);
    this.materials.push(material);
    return material;
  }
}
