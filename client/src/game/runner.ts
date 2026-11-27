import {
  BoxGeometry,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
} from 'three';
import type { BufferGeometry, Material } from 'three';

export class Runner {
  readonly root = new Group();

  private readonly body = new Group();
  private readonly leftArm = new Group();
  private readonly rightArm = new Group();
  private readonly leftLeg = new Group();
  private readonly rightLeg = new Group();
  private readonly leftKnee = new Group();
  private readonly rightKnee = new Group();
  private readonly shadow: Mesh;
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: Material[] = [];
  private runPhase = 0;
  private stumbleRemaining = 0;
  private poseRemaining = 0;
  private kneelRemaining = 0;
  private celebrateRemaining = 0;
  private lean = 0;

  constructor() {
    const skin = new MeshLambertMaterial({ color: 0xd8a07a });
    const singlet = new MeshLambertMaterial({ color: 0xfc4c02 });
    const shorts = new MeshLambertMaterial({ color: 0x111827 });
    const shoe = new MeshLambertMaterial({ color: 0xf8fafc });
    const hair = new MeshLambertMaterial({ color: 0x2b1d14 });
    const bib = new MeshLambertMaterial({ color: 0xf8fafc });
    const bibStripe = new MeshLambertMaterial({ color: 0xfc4c02 });
    const shades = new MeshLambertMaterial({ color: 0x0f172a });
    const shadowMaterial = new MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.materials.push(
      skin,
      singlet,
      shorts,
      shoe,
      hair,
      bib,
      bibStripe,
      shades,
      shadowMaterial,
    );

    this.root.add(this.body);

    this.body.add(this.box([0.62, 0.72, 0.34], singlet, [0, 1.28, 0]));
    this.body.add(this.box([0.5, 0.26, 0.32], shorts, [0, 0.86, 0]));
    this.body.add(this.box([0.3, 0.32, 0.3], skin, [0, 1.84, 0]));
    this.body.add(this.box([0.32, 0.09, 0.32], hair, [0, 2.02, 0]));
    this.body.add(this.box([0.32, 0.055, 0.02], shades, [0, 1.86, -0.165]));
    this.body.add(this.box([0.28, 0.32, 0.02], bib, [0, 1.3, 0.18]));
    this.body.add(this.box([0.18, 0.05, 0.01], bibStripe, [0, 1.4, 0.192]));

    this.leftArm.position.set(-0.4, 1.56, 0);
    this.rightArm.position.set(0.4, 1.56, 0);
    this.leftArm.add(this.box([0.17, 0.14, 0.17], singlet, [0, -0.06, 0]));
    this.rightArm.add(this.box([0.17, 0.14, 0.17], singlet, [0, -0.06, 0]));
    this.leftArm.add(this.box([0.13, 0.38, 0.13], skin, [0, -0.19, 0]));
    this.rightArm.add(this.box([0.13, 0.38, 0.13], skin, [0, -0.19, 0]));

    const leftElbow = new Group();
    leftElbow.position.y = -0.38;
    leftElbow.rotation.x = 0.85;
    leftElbow.add(this.box([0.12, 0.32, 0.12], skin, [0, -0.16, 0]));
    leftElbow.add(this.box([0.13, 0.12, 0.13], skin, [0, -0.34, 0]));
    this.leftArm.add(leftElbow);

    const rightElbow = new Group();
    rightElbow.position.y = -0.38;
    rightElbow.rotation.x = 0.85;
    rightElbow.add(this.box([0.12, 0.32, 0.12], skin, [0, -0.16, 0]));
    rightElbow.add(this.box([0.13, 0.12, 0.13], skin, [0, -0.34, 0]));
    this.rightArm.add(rightElbow);

    this.body.add(this.leftArm, this.rightArm);

    this.leftLeg.position.set(-0.17, 0.86, 0);
    this.rightLeg.position.set(0.17, 0.86, 0);
    this.leftLeg.add(this.box([0.18, 0.44, 0.18], skin, [0, -0.22, 0]));
    this.rightLeg.add(this.box([0.18, 0.44, 0.18], skin, [0, -0.22, 0]));

    this.leftKnee.position.y = -0.44;
    this.rightKnee.position.y = -0.44;
    this.leftKnee.add(this.box([0.16, 0.4, 0.16], skin, [0, -0.2, 0]));
    this.rightKnee.add(this.box([0.16, 0.4, 0.16], skin, [0, -0.2, 0]));
    this.leftKnee.add(this.box([0.2, 0.12, 0.32], shoe, [0, -0.42, -0.07]));
    this.rightKnee.add(this.box([0.2, 0.12, 0.32], shoe, [0, -0.42, -0.07]));
    this.leftLeg.add(this.leftKnee);
    this.rightLeg.add(this.rightKnee);
    this.body.add(this.leftLeg, this.rightLeg);

    const shadowGeometry = new CircleGeometry(0.62, 18);
    this.geometries.push(shadowGeometry);
    this.shadow = new Mesh(shadowGeometry, shadowMaterial);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.015;
    this.root.add(this.shadow);
  }

  private box(
    size: [number, number, number],
    material: Material,
    position: [number, number, number],
  ): Mesh {
    const geometry = new BoxGeometry(size[0], size[1], size[2]);
    this.geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    return mesh;
  }

  update(dt: number, intensity: number): void {
    const run = Math.max(0, Math.min(1, intensity));
    this.runPhase += dt * (8.4 + run * 4.2) * (0.4 + run * 0.6);
    this.stumbleRemaining = Math.max(0, this.stumbleRemaining - dt);
    this.poseRemaining = Math.max(0, this.poseRemaining - dt);
    this.kneelRemaining = Math.max(0, this.kneelRemaining - dt);
    this.celebrateRemaining = Math.max(0, this.celebrateRemaining - dt);

    const swing = Math.sin(this.runPhase);
    const idle = 1 - run;
    const stumble = this.stumbleRemaining > 0 ? 1 : 0;
    const pose = this.poseRemaining > 0 ? 1 : 0;
    const kneel = this.kneelRemaining > 0 ? 1 : 0;
    const celebrate = this.celebrateRemaining > 0 ? 1 : 0;

    this.leftLeg.rotation.x = swing * 0.95 * run + Math.sin(this.runPhase * 0.55) * 0.03 * idle;
    this.rightLeg.rotation.x = -swing * 0.95 * run;
    this.leftKnee.rotation.x = -Math.max(0, -swing) * 1.25 * run + 0.08;
    this.rightKnee.rotation.x = -Math.max(0, swing) * 1.25 * run + 0.08;

    this.leftArm.rotation.x = -swing * 0.8 * run;
    this.rightArm.rotation.x = swing * 0.8 * run;
    this.leftArm.rotation.z = 0;
    this.rightArm.rotation.z = 0;

    if (kneel > 0) {
      this.leftLeg.rotation.x = -1.15;
      this.rightLeg.rotation.x = 0.75;
      this.leftKnee.rotation.x = 1.35;
      this.rightKnee.rotation.x = 0.55;
      this.leftArm.rotation.x = 0.55;
      this.rightArm.rotation.x = 0.55;
      this.leftArm.rotation.z = -0.12;
      this.rightArm.rotation.z = 0.12;
    } else if (celebrate > 0) {
      this.leftArm.rotation.x = 2.9;
      this.rightArm.rotation.x = 2.9;
      this.leftArm.rotation.z = -0.55;
      this.rightArm.rotation.z = 0.55;
    } else {
      if (stumble > 0) {
        this.leftArm.rotation.x += 0.75;
        this.rightArm.rotation.x -= 0.75;
        this.leftArm.rotation.z = -0.35;
        this.rightArm.rotation.z = 0.35;
      }

      if (pose > 0) {
        this.leftArm.rotation.x = 2.7;
        this.rightArm.rotation.x = 2.7;
        this.leftArm.rotation.z = -0.38;
        this.rightArm.rotation.z = 0.38;
      }
    }

    const bounce = Math.abs(Math.cos(this.runPhase));
    this.body.position.y = kneel
      ? -0.42
      : bounce * 0.06 * run + pose * 0.08 + celebrate * Math.abs(Math.sin(this.runPhase * 0.85)) * 0.16;
    this.body.rotation.x = kneel
      ? 0.52
      : -0.07 * run + stumble * 0.34 - celebrate * 0.05;
    this.body.rotation.z = kneel
      ? 0
      : Math.sin(this.runPhase * 0.5) * 0.018 * run + this.lean;

    this.shadow.scale.setScalar(1 + bounce * 0.07 * run);
  }

  stumble(seconds = 0.4): void {
    this.stumbleRemaining = Math.max(this.stumbleRemaining, seconds);
  }

  pose(seconds = 0.8): void {
    this.poseRemaining = Math.max(this.poseRemaining, seconds);
  }

  kneel(seconds = 1.6): void {
    this.kneelRemaining = Math.max(this.kneelRemaining, seconds);
  }

  celebrate(seconds = 2.6): void {
    this.celebrateRemaining = Math.max(this.celebrateRemaining, seconds);
  }

  standUp(): void {
    this.stumbleRemaining = 0;
    this.poseRemaining = 0;
    this.kneelRemaining = 0;
    this.celebrateRemaining = 0;
  }

  setLean(value: number): void {
    this.lean = Math.max(-0.35, Math.min(0.35, value));
  }

  dispose(): void {
    this.geometries.forEach((geometry) => geometry.dispose());
    this.materials.forEach((material) => material.dispose());
    this.root.removeFromParent();
  }
}
