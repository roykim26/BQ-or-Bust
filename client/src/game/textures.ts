import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D context unavailable.');
  return { canvas, context };
}

function finishTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Asphalt tile with two dashed lane lines. One tile spans 12 world metres. */
export function createRoadTexture(): CanvasTexture {
  const { canvas, context } = createCanvas(128, 256);

  context.fillStyle = '#2f343c';
  context.fillRect(0, 0, 128, 256);

  for (let index = 0; index < 520; index += 1) {
    const x = Math.random() * 128;
    const y = Math.random() * 256;
    const shade = 40 + Math.floor(Math.random() * 34);
    context.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 9}, 0.55)`;
    context.fillRect(x, y, 1.4, 1.4);
  }

  context.fillStyle = 'rgba(226, 232, 240, 0.78)';
  context.fillRect(42, 0, 4, 92);
  context.fillRect(82, 0, 4, 92);

  context.fillStyle = 'rgba(226, 232, 240, 0.32)';
  context.fillRect(3, 0, 3, 256);
  context.fillRect(122, 0, 3, 256);

  const texture = finishTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

/** Grayscale facade with windows; instance colours tint it per building. */
export function createBuildingTexture(): CanvasTexture {
  const { canvas, context } = createCanvas(64, 64);

  context.fillStyle = '#d8d8d8';
  context.fillRect(0, 0, 64, 64);

  const columns = 4;
  const rows = 5;
  const windowWidth = 8;
  const windowHeight = 6;
  const gapX = (64 - columns * windowWidth) / (columns + 1);
  const gapY = (64 - rows * windowHeight) / (rows + 1);

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const lit = Math.random() < 0.18;
      context.fillStyle = lit ? 'rgba(250, 204, 137, 0.85)' : 'rgba(64, 75, 92, 0.72)';
      context.fillRect(
        gapX + column * (windowWidth + gapX),
        gapY + row * (windowHeight + gapY),
        windowWidth,
        windowHeight,
      );
    }
  }

  context.fillStyle = 'rgba(255, 255, 255, 0.35)';
  context.fillRect(0, 0, 64, 2);

  return finishTexture(canvas);
}

function fitFontSize(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  family: string,
): number {
  let size = startSize;
  while (size > 18) {
    context.font = `900 ${size}px ${family}`;
    if (context.measureText(text).width <= maxWidth) return size;
    size -= 3;
  }
  return size;
}

export function createSignTexture(
  title: string,
  subtitle: string,
  accent: string,
  background = '#0F172A',
): CanvasTexture {
  const { canvas, context } = createCanvas(512, 160);

  context.fillStyle = background;
  context.fillRect(0, 0, 512, 160);

  context.fillStyle = accent;
  context.fillRect(0, 0, 512, 10);
  context.fillRect(0, 150, 512, 10);
  context.fillRect(0, 0, 10, 160);
  context.fillRect(502, 0, 10, 160);

  context.fillStyle = '#F8FAFC';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  const titleSize = fitFontSize(context, title, 452, 46, 'Archivo, sans-serif');
  context.font = `900 ${titleSize}px Archivo, sans-serif`;
  context.fillText(title, 256, 68);

  context.fillStyle = accent;
  context.font = '700 18px "IBM Plex Mono", monospace';
  context.fillText(subtitle, 256, 112);

  return finishTexture(canvas);
}
