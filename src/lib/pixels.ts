import { AlphaType, ColorType, Skia, type SkImage } from '@shopify/react-native-skia';

/** Pixels looked at to find the colours; the rest are then matched to them. */
const SAMPLE = 2500;
const ROUNDS = 8;

/**
 * The image in only `count` colours, the ones that suit it best, so it can be painted or built with that many pens or
 * beads. The same image always gives the same colours, because a half finished picture must not change.
 */
export function fewerColors(image: SkImage, count: number): SkImage {
  const width = image.width();
  const height = image.height();
  const info = { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };
  const read = image.readPixels(0, 0, info);
  if (!read) return image;
  const pixels = Uint8Array.from(read);
  const total = width * height;
  const step = Math.max(1, Math.floor(total / SAMPLE));
  const away = (i: number, c: number[]) => (pixels[i] - c[0]) ** 2 + (pixels[i + 1] - c[1]) ** 2 + (pixels[i + 2] - c[2]) ** 2;

  // Each first colour is the one least like those already found, so a small red mouth gets its own red.
  const colors = [[pixels[0], pixels[1], pixels[2]]];
  const nearest = new Float64Array(Math.ceil(total / step)).fill(Infinity);
  while (colors.length < count) {
    const last = colors[colors.length - 1];
    let best = 0;
    for (let n = 0; n * step < total; n++) {
      nearest[n] = Math.min(nearest[n], away(n * step * 4, last));
      if (nearest[n] > nearest[best]) best = n;
    }
    if (nearest[best] === 0) break;
    const i = best * step * 4;
    colors.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
  }
  const closest = (i: number) => {
    let best = 0;
    let shortest = Infinity;
    for (let c = 0; c < colors.length; c++) {
      const d = away(i, colors[c]);
      if (d < shortest) {
        shortest = d;
        best = c;
      }
    }
    return best;
  };
  // Then every colour moves to the middle of the pixels that chose it.
  for (let round = 0; round < ROUNDS; round++) {
    const sums = colors.map(() => [0, 0, 0, 0]);
    for (let n = 0; n < total; n += step) {
      const sum = sums[closest(n * 4)];
      for (let c = 0; c < 3; c++) sum[c] += pixels[n * 4 + c];
      sum[3]++;
    }
    sums.forEach((sum, c) => {
      if (sum[3] > 0) colors[c] = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
    });
  }
  for (let i = 0; i < pixels.length; i += 4) {
    const color = colors[closest(i)];
    for (let c = 0; c < 3; c++) pixels[i + c] = Math.round(color[c]);
    pixels[i + 3] = 255;
  }
  return Skia.Image.MakeImage(info, Skia.Data.fromBytes(pixels), width * 4) ?? image;
}
