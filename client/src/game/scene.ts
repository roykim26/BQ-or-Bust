import {
  ACESFilmicToneMapping,
  BackSide,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import type { QualityTier } from './types';
import type { RegionPalette } from './world';

export const QUALITY_SETTINGS: Record<
  QualityTier,
  { dprCap: number; fogNear: number; fogFar: number }
> = {
  high: { dprCap: 2, fogNear: 42, fogFar: 180 },
  medium: { dprCap: 1.5, fogNear: 34, fogFar: 150 },
  low: { dprCap: 1.25, fogNear: 28, fogFar: 120 },
};

const SKY_VERTEX_SHADER = `
  varying vec3 vDirection;

  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  varying vec3 vDirection;

  void main() {
    float height = clamp(vDirection.y * 1.15 + 0.24, 0.0, 1.0);
    vec3 color = mix(uBottomColor, uTopColor, pow(height, 0.85));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class GameScene {
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly renderer: WebGLRenderer;

  private readonly sky: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly fog: Fog;
  private readonly hemisphere: HemisphereLight;
  private readonly sun: DirectionalLight;
  private readonly targetTop = new Color('#8fb8d9');
  private readonly targetBottom = new Color('#dbe6ee');
  private readonly targetFog = new Color('#dbe6ee');
  private readonly targetSun = new Color('#ffe8cf');
  private readonly targetHemisphereSky = new Color('#bfd7f0');
  private readonly targetHemisphereGround = new Color('#6b6f63');
  private shake = 0;
  private speedBoost = 0;
  private finishOrbit: number | null = null;
  private finishTargetX = 0;
  private reducedMotion = false;

  constructor(host: HTMLElement, quality: QualityTier) {
    this.renderer = new WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(0x0f172a, 1);
    this.renderer.domElement.className = 'game-canvas';
    host.appendChild(this.renderer.domElement);

    this.camera = new PerspectiveCamera(58, 1, 0.1, 460);
    this.camera.position.set(0, 3.5, 6.6);
    this.camera.lookAt(0, 1.2, -10);

    this.fog = new Fog(0xdbe6ee, QUALITY_SETTINGS[quality].fogNear, QUALITY_SETTINGS[quality].fogFar);
    this.scene.fog = this.fog;

    const skyMaterial = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new Color('#8fb8d9') },
        uBottomColor: { value: new Color('#dbe6ee') },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
    this.sky = new Mesh(new SphereGeometry(300, 20, 12), skyMaterial);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    this.hemisphere = new HemisphereLight(0xbfd7f0, 0x6b6f63, 1.35);
    this.scene.add(this.hemisphere);

    this.sun = new DirectionalLight(0xffe8cf, 2.0);
    this.sun.position.set(9, 18, 7);
    this.scene.add(this.sun);

    this.setQuality(quality);
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setQuality(tier: QualityTier): void {
    const settings = QUALITY_SETTINGS[tier];
    const deviceRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(deviceRatio, settings.dprCap));
    this.fog.near = settings.fogNear;
    this.fog.far = settings.fogFar;
  }

  applyPalette(palette: RegionPalette): void {
    this.targetTop.set(palette.sky);
    this.targetBottom.set(palette.fog);
    this.targetFog.set(palette.fog);
    this.targetSun.set(palette.sun);
    this.targetHemisphereSky.set(palette.sky);
    this.targetHemisphereGround.set(palette.ground);
  }

  addShake(amount: number): void {
    if (this.reducedMotion) return;
    this.shake = Math.min(0.55, this.shake + amount);
  }

  setSpeedBoost(value: number): void {
    this.speedBoost = Math.max(0, Math.min(1, value));
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
    if (reducedMotion) this.shake = 0;
  }

  /** 0..1 finish orbit progress; null restores the normal chase camera. */
  setFinishOrbit(progress: number | null, targetX = 0): void {
    this.finishOrbit = progress === null ? null : Math.max(0, Math.min(1, progress));
    this.finishTargetX = targetX;
  }

  update(dt: number, elapsed: number): void {
    const blend = Math.min(1, dt * 1.8);
    const uniforms = this.sky.material.uniforms;
    (uniforms.uTopColor.value as Color).lerp(this.targetTop, blend);
    (uniforms.uBottomColor.value as Color).lerp(this.targetBottom, blend);
    this.fog.color.lerp(this.targetFog, blend);
    this.hemisphere.color.lerp(this.targetHemisphereSky, blend);
    this.hemisphere.groundColor.lerp(this.targetHemisphereGround, blend);
    this.sun.color.lerp(this.targetSun, blend);

    const fovTarget = 58 + this.speedBoost * 8;
    if (dt > 0 && Math.abs(this.camera.fov - fovTarget) > 0.02) {
      this.camera.fov += (fovTarget - this.camera.fov) * Math.min(1, dt * 2.6);
      this.camera.updateProjectionMatrix();
    }

    this.sky.position.copy(this.camera.position);

    if (this.finishOrbit !== null) {
      const angle = Math.PI * (0.28 + this.finishOrbit * 0.94);
      const radius = 5.6;
      const lift = Math.sin(this.finishOrbit * Math.PI) * 0.4;
      this.camera.position.set(
        this.finishTargetX + Math.sin(angle) * radius,
        2.5 + lift,
        Math.cos(angle) * radius + 0.6,
      );
      this.camera.lookAt(this.finishTargetX, 1.15, 0);
      this.sky.position.copy(this.camera.position);
      return;
    }

    this.camera.position.x = Math.sin(elapsed * 0.5) * 0.055;
    this.camera.position.y = 3.5 + Math.sin(elapsed * 1.1) * 0.025;
    this.camera.position.z = 6.6;

    if (this.shake > 0.001 && !this.reducedMotion) {
      this.camera.position.x += (Math.random() * 2 - 1) * this.shake * 0.14;
      this.camera.position.y += (Math.random() * 2 - 1) * this.shake * 0.1;
      this.shake = Math.max(0, this.shake - dt * 1.8);
    }

    this.camera.lookAt(0, 1.2, -10);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.scene.remove(this.sky);
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    try {
      this.renderer.forceContextLoss();
    } catch {
      // The context can already be gone when disposal follows a context loss.
    }
  }
}
