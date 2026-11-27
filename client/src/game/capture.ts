import { PerspectiveCamera, SRGBColorSpace, WebGLRenderTarget } from 'three';
import type { Scene, WebGLRenderer } from 'three';

export interface FinishCaptureView {
  position: { x: number; y: number; z: number };
  quaternion: { x: number; y: number; z: number; w: number };
  fov: number;
}

/**
 * Renders the current scene into an offscreen target and returns a JPEG data
 * URL. Any WebGL/readback failure returns null so the share card can fall back
 * to its photo-less layout.
 */
export function captureFinishFrame(
  renderer: WebGLRenderer,
  scene: Scene,
  view: FinishCaptureView,
  width = 540,
  height = 675,
): string | null {
  let target: WebGLRenderTarget | null = null;
  let previous: WebGLRenderTarget | null = null;

  try {
    const camera = new PerspectiveCamera(view.fov, width / height, 0.1, 460);
    camera.position.set(view.position.x, view.position.y, view.position.z);
    camera.quaternion.set(
      view.quaternion.x,
      view.quaternion.y,
      view.quaternion.z,
      view.quaternion.w,
    );

    target = new WebGLRenderTarget(width, height);
    target.texture.colorSpace = SRGBColorSpace;

    previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);

    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;

    const image = context.createImageData(width, height);
    const rowBytes = width * 4;
    for (let row = 0; row < height; row += 1) {
      const source = (height - 1 - row) * rowBytes;
      image.data.set(pixels.subarray(source, source + rowBytes), row * rowBytes);
    }
    context.putImageData(image, 0, 0);

    return canvas.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  } finally {
    renderer.setRenderTarget(previous);
    if (target) target.dispose();
  }
}
