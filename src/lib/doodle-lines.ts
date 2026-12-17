import { AlphaType, ColorType, FilterMode, MipmapMode, rect, Skia, TileMode, type SkCanvas, type SkImage } from '@shopify/react-native-skia';

import { surfaceEffect } from './shaders';

/** The wall or paper is worked out on a small copy of the photo: it changes slowly, so detail would only cost time. */
const WORK_SIDE = 320;
/** How far around a spot the surface colour is taken from, as a share of the photo's longest side. */
const WINDOW = 0.025;

/** The doodle photo with every mark removed, blurred and small, and whether that surface is dark (a blackboard, a dark wall). */
export type Surface = { image: SkImage; dark: boolean };

const rgba = (width: number, height: number) => ({ width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });

/** Draws on a CPU surface, so the result can be shared with the canvas thread and read back. */
function paint(width: number, height: number, draw: (canvas: SkCanvas) => void) {
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('Could not make an offscreen surface');
  draw(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
}

function blurred(image: SkImage, sigma: number) {
  return paint(image.width(), image.height(), (canvas) => {
    const brush = Skia.Paint();
    brush.setImageFilter(Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null));
    canvas.drawImage(image, 0, 0, brush);
  });
}

const shaderOf = (image: SkImage) => image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None);

/** Works out the colour of the wall or paper under the doodles, spot by spot, so shadows and uneven light are not taken for lines. */
export function measureSurface(photo: SkImage): Surface {
  const source = photo.makeNonTextureImage() ?? photo;
  const width = source.width();
  const height = source.height();
  const k = Math.min(1, WORK_SIDE / Math.max(width, height));
  const w = Math.max(8, Math.round(width * k));
  const h = Math.max(8, Math.round(height * k));
  const small = rect(0, 0, w, h);
  const sigma = Math.max(w, h) * WINDOW;

  const shrunk = paint(w, h, (canvas) => canvas.drawImageRectOptions(source, rect(0, 0, width, height), small, FilterMode.Linear, MipmapMode.Linear, null));
  // A plain blur is the first guess. Each refining step then ignores pixels unlike that guess, which are the marks.
  let guess = blurred(shrunk, sigma);
  for (const tolerance of [0.03, 0.012]) {
    const shader = surfaceEffect().makeShaderWithChildren([sigma * 2, tolerance], [shaderOf(shrunk), shaderOf(guess)]);
    guess = paint(w, h, (canvas) => {
      const brush = Skia.Paint();
      brush.setShader(shader);
      canvas.drawRect(small, brush);
    });
  }
  const image = blurred(guess, sigma * 0.4);

  const pixels = image.readPixels(0, 0, rgba(w, h));
  let light = 0;
  if (pixels) {
    for (let i = 0; i < pixels.length; i += 4) light += 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
    light /= (pixels.length / 4) * 255;
  }
  return { image, dark: light < 0.45 };
}

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/**
 * The line at a point of the doodle photo, in its own pixels: the colour of the pixels around the tap that
 * stand out most from the surface, and the surface colour there. Null when the tap landed on bare wall or paper.
 */
export function pickInk(photo: SkImage, surface: Surface, x: number, y: number): { line: string; surface: string } | null {
  const source = photo.makeNonTextureImage() ?? photo;
  const width = source.width();
  const height = source.height();
  if (x < 0 || y < 0 || x >= width || y >= height) return null;

  const r = Math.max(3, Math.round(Math.max(width, height) * 0.004));
  const x0 = Math.max(0, Math.round(x) - r);
  const y0 = Math.max(0, Math.round(y) - r);
  const pw = Math.min(width, Math.round(x) + r + 1) - x0;
  const ph = Math.min(height, Math.round(y) + r + 1) - y0;
  const patch = source.readPixels(x0, y0, rgba(pw, ph));

  const sw = surface.image.width();
  const sh = surface.image.height();
  const sx = Math.min(sw - 1, Math.floor((x / width) * sw));
  const sy = Math.min(sh - 1, Math.floor((y / height) * sh));
  const under = surface.image.readPixels(sx, sy, rgba(1, 1));
  if (!patch || !under) return null;

  const scored: { d: number; i: number }[] = [];
  for (let i = 0; i < patch.length; i += 4) {
    scored.push({ d: Math.hypot(patch[i] - under[0], patch[i + 1] - under[1], patch[i + 2] - under[2]), i });
  }
  scored.sort((a, b) => b.d - a.d);
  if (scored[0].d < 30) return null;

  // The top fifth, so one noisy pixel does not decide the colour.
  const top = scored.slice(0, Math.max(1, Math.round(scored.length * 0.2)));
  const sum = [0, 0, 0];
  for (const { i } of top) for (let c = 0; c < 3; c++) sum[c] += patch[i + c];
  return { line: hex(sum[0] / top.length, sum[1] / top.length, sum[2] / top.length), surface: hex(under[0], under[1], under[2]) };
}

/** OKLab of a colour, matching the line shader. */
function toOklab(color: string): number[] {
  const [r, g, b] = Skia.Color(color);
  const l = [r * r, g * g, b * b];
  const lms = [
    0.4122215 * l[0] + 0.5363325 * l[1] + 0.051446 * l[2],
    0.2119035 * l[0] + 0.6806995 * l[1] + 0.107397 * l[2],
    0.0883025 * l[0] + 0.2817188 * l[1] + 0.6299787 * l[2],
  ].map((v) => Math.cbrt(Math.max(v, 0)));
  return [
    0.2104543 * lms[0] + 0.7936178 * lms[1] - 0.004072 * lms[2],
    1.9779985 * lms[0] - 2.4285922 * lms[1] + 0.4505937 * lms[2],
    0.025904 * lms[0] + 0.7827718 * lms[1] - 0.8086758 * lms[2],
  ];
}

/** How a picked line differs from the surface under it, in OKLab, which the line shader compares every mark with. */
export function inkShift(ink: { line: string; surface: string } | null): number[] {
  if (!ink) return [0, 0, 0];
  const line = toOklab(ink.line);
  const ground = toOklab(ink.surface);
  return line.map((v, i) => v - ground[i]);
}
