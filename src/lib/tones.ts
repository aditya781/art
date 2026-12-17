import { AlphaType, ColorType, FilterMode, MipmapMode, rect, Skia, TileMode, type SkCanvas, type SkImage } from '@shopify/react-native-skia';

import type { Adjust } from '@/store/projects';

import { adjustEffect } from './shaders';

/** Longest side of the small copy that tones are read from; no art style looks at finer detail than this. */
const WORK_SIDE = 480;

/** Draws on a CPU surface, so the pixels can be read back. */
function paint(width: number, height: number, draw: (canvas: SkCanvas) => void) {
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('Could not make an offscreen surface');
  draw(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
}

/** A small copy of the photo. Made once per photo, because reading the full photo is the slow part. */
export function shrinkPhoto(photo: SkImage): SkImage {
  const source = photo.makeNonTextureImage() ?? photo;
  const width = source.width();
  const height = source.height();
  const k = Math.min(1, WORK_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * k));
  const h = Math.max(1, Math.round(height * k));
  return paint(w, h, (canvas) => canvas.drawImageRectOptions(source, rect(0, 0, width, height), rect(0, 0, w, h), FilterMode.Linear, MipmapMode.Linear, null));
}

/** The middle of the photo as a small square, a little above the centre of an upright one, where a face usually is. */
export function squarePhoto(photo: SkImage, size: number): SkImage {
  const small = shrinkPhoto(photo);
  const side = Math.min(small.width(), small.height());
  const from = rect((small.width() - side) / 2, (small.height() - side) * 0.3, side, side);
  return paint(size, size, (canvas) => canvas.drawImageRectOptions(small, from, rect(0, 0, size, size), FilterMode.Linear, MipmapMode.Linear, null));
}

/**
 * The adjusted photo with one pixel for each cell, the average of what the cell covers. The photo covers `across` by
 * `down` cells, which need not be whole numbers when the last row of cells is cut off.
 */
export function toneImage(small: SkImage, adjust: Adjust, cols: number, rows: number, across = cols, down = rows): SkImage {
  const from = rect(0, 0, small.width(), small.height());
  const averaged = paint(cols, rows, (canvas) => {
    // Filled to the edge first: a cell that is cut off would otherwise be mixed with nothing, which counts as black.
    canvas.drawImageRectOptions(small, from, rect(0, 0, cols, rows), FilterMode.Linear, MipmapMode.Linear, null);
    canvas.drawImageRectOptions(small, from, rect(0, 0, across, down), FilterMode.Linear, MipmapMode.Linear, null);
  });
  return paint(cols, rows, (canvas) => {
    const brush = Skia.Paint();
    brush.setShader(
      adjustEffect().makeShaderWithChildren(
        [adjust.brightness, adjust.contrast, adjust.saturation, adjust.tones, 0],
        [averaged.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Nearest, MipmapMode.None)],
      ),
    );
    canvas.drawRect(rect(0, 0, cols, rows), brush);
  });
}

/** How dark each pixel of a tone image is, row by row, from 0 (white) to 1 (black). */
export function readDarkness(tones: SkImage): Float32Array {
  const cols = tones.width();
  const rows = tones.height();
  const dark = new Float32Array(cols * rows);
  const pixels = tones.readPixels(0, 0, { width: cols, height: rows, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!pixels) return dark;
  for (let i = 0; i < dark.length; i++) {
    dark[i] = 1 - (0.2126 * pixels[i * 4] + 0.7152 * pixels[i * 4 + 1] + 0.0722 * pixels[i * 4 + 2]) / 255;
  }
  return dark;
}

/** The darkest and lightest tones that matter in the adjusted photo, 0 (black) to 1 (white), without stray specks. */
export function toneRange(small: SkImage, adjust: Adjust): number[] {
  const sorted = readDarkness(toneImage(small, adjust, 64, 64)).sort();
  const lightest = 1 - sorted[Math.floor(sorted.length * 0.02)];
  const darkest = 1 - sorted[Math.floor(sorted.length * 0.98)];
  // A photo of nearly one tone is left as it is, rather than blown up into noise.
  return lightest - darkest < 0.1 ? [0, 1] : [darkest, lightest];
}

/** A softened copy, in which small shapes melt into large ones. `amount` is in pixels of the small copy. */
export function softenPhoto(small: SkImage, amount: number): SkImage {
  return paint(small.width(), small.height(), (canvas) => {
    const brush = Skia.Paint();
    brush.setImageFilter(Skia.ImageFilter.MakeBlur(amount, amount, TileMode.Clamp, null));
    canvas.drawImage(small, 0, 0, brush);
  });
}
