import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
} from 'three';
import type { Vector3 } from 'three';
import type { QualityTier } from './types';
import type { WeatherKind } from './weather';

const CONFETTI_COLORS = ['#fc4c02', '#facc15', '#38bdf8', '#f472b6', '#f8fafc', '#a3e635'];

const RAIN_COUNTS: Record<QualityTier, number> = { high: 400, medium: 200, low: 0 };
const CONFETTI_COUNTS: Record<QualityTier, number> = { high: 140, medium: 100, low: 50 };

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  gravity: number;
}

/** A fixed-capacity CPU particle pool rendered as a single Points draw call. */
class BurstSystem {
  readonly points: Points<BufferGeometry, PointsMaterial>;

  private readonly positions: Float32Array;
  private readonly particles: Particle[];
  private readonly capacity: number;
  private cursor = 0;

  constructor(color: string, size: number, capacity: number, opacity: number) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    for (let index = 0; index < capacity; index += 1) {
      this.positions[index * 3 + 1] = -999;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    const material = new PointsMaterial({
      color,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;

    this.particles = Array.from({ length: capacity }, () => ({
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      gravity: 0,
    }));
  }

  burst(
    x: number,
    z: number,
    count: number,
    spread: number,
    rise: number,
    life: number,
    gravity: number,
  ): void {
    const total = Math.min(count, this.capacity);
    for (let index = 0; index < total; index += 1) {
      const particle = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
      particle.x = x + (Math.random() - 0.5) * spread;
      particle.y = 0.06 + Math.random() * 0.16;
      particle.z = z + (Math.random() - 0.5) * 0.5;
      particle.vx = (Math.random() - 0.5) * spread * 2.4;
      particle.vy = 0.5 + Math.random() * rise;
      particle.vz = (Math.random() - 0.5) * 1.6;
      particle.life = life * (0.7 + Math.random() * 0.7);
      particle.gravity = gravity;
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const attribute = this.points.geometry.getAttribute('position') as BufferAttribute;
    for (let index = 0; index < this.capacity; index += 1) {
      const particle = this.particles[index];
      if (particle.life <= 0) continue;
      particle.life -= dt;
      if (particle.life <= 0 || particle.y < -0.2) {
        particle.life = 0;
        this.positions[index * 3 + 1] = -999;
        continue;
      }
      particle.vy -= particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      this.positions[index * 3] = particle.x;
      this.positions[index * 3 + 1] = particle.y;
      this.positions[index * 3 + 2] = particle.z;
    }
    attribute.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

class RainSystem {
  readonly points: Points<BufferGeometry, PointsMaterial>;

  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;
  private readonly capacity: number;
  private visible = false;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.speeds = new Float32Array(capacity);
    for (let index = 0; index < capacity; index += 1) {
      this.positions[index * 3] = (Math.random() - 0.5) * 28;
      this.positions[index * 3 + 1] = Math.random() * 18;
      this.positions[index * 3 + 2] = -30 + Math.random() * 34;
      this.speeds[index] = 13 + Math.random() * 9;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    const material = new PointsMaterial({
      color: '#cfe0ef',
      size: 0.11,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.points.visible = visible;
  }

  isVisible(): boolean {
    return this.visible;
  }

  setCount(count: number): void {
    this.points.geometry.setDrawRange(0, Math.max(0, Math.min(count, this.capacity)));
  }

  update(dt: number, camera: Vector3): void {
    if (!this.visible || dt <= 0) return;
    const attribute = this.points.geometry.getAttribute('position') as BufferAttribute;
    for (let index = 0; index < this.capacity; index += 1) {
      let x = this.positions[index * 3];
      let y = this.positions[index * 3 + 1];
      let z = this.positions[index * 3 + 2];
      y -= this.speeds[index] * dt;
      x += 2.8 * dt;
      if (y < 0.05 || Math.abs(z - camera.z) > 38) {
        x = camera.x - 14 + Math.random() * 28;
        y = 11 + Math.random() * 9;
        z = camera.z - 32 + Math.random() * 36;
      }
      this.positions[index * 3] = x;
      this.positions[index * 3 + 1] = y;
      this.positions[index * 3 + 2] = z;
    }
    attribute.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

interface ConfettiPiece {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  tilt: number;
  angle: number;
  phase: number;
}

class ConfettiSystem {
  readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;

  private readonly capacity: number;
  private readonly pieces: ConfettiPiece[];
  private readonly dummy = new Object3D();
  private activeCount = 0;
  private elapsed = 0;

  constructor(capacity: number) {
    this.capacity = capacity;
    const geometry = new PlaneGeometry(0.09, 0.16);
    const material = new MeshBasicMaterial({
      side: DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.count = 0;

    this.pieces = Array.from({ length: capacity }, () => ({
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      tilt: 0,
      angle: 0,
      phase: 0,
    }));

    const color = new Color();
    for (let index = 0; index < capacity; index += 1) {
      color.set(CONFETTI_COLORS[index % CONFETTI_COLORS.length]);
      this.mesh.setColorAt(index, color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  setCapacity(count: number): void {
    this.activeCount = Math.min(this.activeCount, count);
    this.mesh.count = this.mesh.visible ? this.activeCount : 0;
  }

  burst(x: number, count: number): void {
    const total = Math.min(count, this.capacity);
    this.activeCount = total;
    this.elapsed = 0;
    for (let index = 0; index < total; index += 1) {
      const piece = this.pieces[index];
      piece.x = x + (Math.random() - 0.5) * 4.4;
      piece.y = 4.2 + Math.random() * 5.2;
      piece.z = -3.4 + Math.random() * 5.2;
      piece.vx = (Math.random() - 0.5) * 1.4;
      piece.vy = 0.4 + Math.random() * 1.4;
      piece.vz = (Math.random() - 0.5) * 1.4;
      piece.spin = 3 + Math.random() * 7;
      piece.tilt = 2 + Math.random() * 6;
      piece.angle = Math.random() * Math.PI * 2;
      piece.phase = Math.random() * Math.PI * 2;
    }
    this.mesh.count = total;
    this.mesh.visible = true;
    this.writeMatrices(0);
  }

  update(dt: number): void {
    if (!this.mesh.visible || dt <= 0) return;
    this.elapsed += dt;
    for (let index = 0; index < this.activeCount; index += 1) {
      const piece = this.pieces[index];
      piece.vy -= 2.6 * dt;
      piece.x += (piece.vx + Math.sin(this.elapsed * 2 + piece.phase) * 0.35) * dt;
      piece.y += piece.vy * dt;
      piece.z += piece.vz * dt;
      piece.angle += piece.spin * dt;
      if (piece.y < 0.03) {
        piece.y = 0.03;
        piece.vy = 0;
        piece.vx *= 0.9;
        piece.vz *= 0.9;
      }
    }
    this.writeMatrices(this.elapsed);
    if (this.elapsed > 5.5) {
      this.mesh.visible = false;
      this.mesh.count = 0;
    }
  }

  private writeMatrices(elapsed: number): void {
    for (let index = 0; index < this.activeCount; index += 1) {
      const piece = this.pieces[index];
      this.dummy.position.set(piece.x, piece.y, piece.z);
      this.dummy.rotation.set(piece.angle, piece.angle * 0.6, piece.tilt + Math.sin(elapsed + piece.phase) * 0.4);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(index, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/**
 * Presentation-only juice layer: rain, dust, splashes and finish confetti.
 * Never touches gameplay state or the engine RNG.
 */
export class Effects {
  private readonly scene: Scene;
  private readonly root = new Group();
  private readonly rain: RainSystem;
  private readonly dust: BurstSystem;
  private readonly splashBurst: BurstSystem;
  private readonly confettiSystem: ConfettiSystem;
  private quality: QualityTier;
  private weather: WeatherKind;

  constructor(scene: Scene, quality: QualityTier, weather: WeatherKind) {
    this.scene = scene;
    this.quality = quality;
    this.weather = weather;

    this.rain = new RainSystem(RAIN_COUNTS.high);
    this.dust = new BurstSystem('#c8b89a', 0.11, 90, 0.55);
    this.splashBurst = new BurstSystem('#9ed7f2', 0.12, 70, 0.9);
    this.confettiSystem = new ConfettiSystem(CONFETTI_COUNTS.high);

    this.root.add(
      this.rain.points,
      this.dust.points,
      this.splashBurst.points,
      this.confettiSystem.mesh,
    );
    scene.add(this.root);

    this.setQuality(quality);
    this.setWeather(weather);
  }

  setWeather(weather: WeatherKind): void {
    this.weather = weather;
    this.rain.setVisible(weather === 'rain' && this.quality !== 'low');
  }

  setQuality(tier: QualityTier): void {
    this.quality = tier;
    this.rain.setCount(RAIN_COUNTS[tier]);
    this.rain.setVisible(this.weather === 'rain' && tier !== 'low');
    this.confettiSystem.setCapacity(CONFETTI_COUNTS[tier]);
  }

  footstep(x: number): void {
    const count = this.quality === 'low' ? 2 : 4;
    this.dust.burst(x, -0.2, count, 0.5, 0.45, 0.45, 2.2);
  }

  impact(x: number): void {
    this.dust.burst(x, 0, this.quality === 'low' ? 6 : 10, 0.9, 1.2, 0.55, 4.2);
  }

  splash(x: number): void {
    this.splashBurst.burst(x, 0, this.quality === 'low' ? 8 : 16, 1.4, 1.4, 0.6, 6.5);
  }

  confetti(x: number, reducedMotion: boolean): void {
    if (reducedMotion) return;
    this.confettiSystem.burst(x, CONFETTI_COUNTS[this.quality]);
  }

  update(dt: number, camera: Vector3): void {
    this.rain.update(dt, camera);
    this.dust.update(dt);
    this.splashBurst.update(dt);
    this.confettiSystem.update(dt);
  }

  dispose(): void {
    this.scene.remove(this.root);
    this.root.removeFromParent();
    this.rain.dispose();
    this.dust.dispose();
    this.splashBurst.dispose();
    this.confettiSystem.dispose();
  }
}
