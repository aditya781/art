import { PaintStyle, rect, Skia, type SkImage, type SkPicture, type SkPoint, type SkTypeface } from '@shopify/react-native-skia';

import type { Adjust } from '@/store/projects';

import { readDarkness, toneImage, toneRange } from './tones';

/** Steps from the lightest letter to the boldest. Enough for smooth cheeks and skies, few enough to draw quickly. */
const STEPS = 12;
/** Letters that should be fainter than this are left out, which keeps the brightest spots clean. */
const FAINTEST = 0.05;
/** Space between two repeats of the text, and for a space inside it, as shares of the letter size. */
const REPEAT_GAP = 0.1;
const WORD_GAP = 0.2;

type Letters = {
  small: SkImage;
  typeface: SkTypeface;
  width: number;
  height: number;
  /** Height of one line of text, in image pixels. */
  line: number;
  text: string;
  color: string;
  /** Light letters on black paper: the bright parts of the photo are written boldly instead of the dark ones. */
  night: boolean;
  /** The letters take the colours of the photo, which are pale already where the photo is light. */
  colored: boolean;
  adjust: Adjust;
};

/** How strongly each small cell should be written, 0..1, with the edges of the face brought out. */
function strengths(small: SkImage, adjust: Adjust, night: boolean, cols: number, rows: number, across: number, down: number) {
  const dark = readDarkness(toneImage(small, adjust, cols, rows, across, down));
  const [darkest, lightest] = toneRange(small, adjust);
  const level = dark.map((d) => Math.min(1, Math.max(0, (1 - d - darkest) / (lightest - darkest))));
  const wanted = new Float32Array(dark.length);
  const reach = 3;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let sum = 0;
      let count = 0;
      for (let y = Math.max(0, row - reach); y <= Math.min(rows - 1, row + reach); y++) {
        for (let x = Math.max(0, col - reach); x <= Math.min(cols - 1, col + reach); x++) {
          sum += level[y * cols + x];
          count++;
        }
      }
      const light = level[row * cols + col];
      // Text blurs small features, so whatever differs from its surroundings is made to differ more.
      const sharp = Math.min(1, Math.max(0, light + (light - sum / count) * 0.7));
      wanted[row * cols + col] = night ? sharp : 1 - sharp;
    }
  }
  return wanted;
}

/**
 * The photo written out in lines of text, each letter as bold as the photo is dark there. The text runs on like on a
 * printed page, every letter taking its own width, so there are no gaps to spoil the picture. Recorded once, so zooming
 * stays smooth and sharp.
 */
export function writeLetters({ small, typeface, width, height, line, text, color, night, colored, adjust }: Letters): SkPicture {
  // Capitals are 0.7 of the font size tall, and nearly fill the line.
  const size = line * 1.32;
  const font = Skia.Font(typeface, size);
  const words = text.split(/\s+/).filter(Boolean);
  const letters = words.flatMap((word, w) => {
    const ids = font.getGlyphIDs(word);
    const widths = font.getGlyphWidths(ids);
    const gap = (w === words.length - 1 ? REPEAT_GAP : WORD_GAP) * size;
    return ids.map((id, i) => ({ id, width: widths[i], after: i === ids.length - 1 && ids.length * words.length > 1 ? gap : 0 }));
  });
  const groups = Array.from({ length: STEPS }, () => ({ glyphs: [] as number[], positions: [] as SkPoint[] }));

  const rows = Math.max(1, Math.round(height / line));
  // Two cells in each line of height, so a narrow letter is as dark as the narrow strip behind it.
  const cell = line / 2;
  const cols = Math.max(1, Math.ceil(width / cell));
  const wanted = strengths(small, adjust, night, cols, rows, width / cell, height / line);
  const total = letters.reduce((sum, l) => sum + l.width + l.after, 0);

  if (letters.length > 0 && total > 0) {
    for (let row = 0; row < rows; row++) {
      // Every line starts somewhere else in the text, or equal letters would line up into stripes.
      let x = -((row * 0.618) % 1) * total;
      const baseline = (row + 0.5) * line + size * 0.35;
      for (let i = 0; x < width; i++) {
        const letter = letters[i % letters.length];
        if (x + letter.width > 0) {
          const from = Math.max(0, Math.floor(x / cell));
          const to = Math.min(cols - 1, Math.max(from, Math.floor((x + letter.width * 0.99) / cell)));
          let sum = 0;
          for (let col = from; col <= to; col++) sum += wanted[row * cols + col];
          const strength = sum / (to - from + 1);
          if (strength > FAINTEST) {
            const group = groups[Math.min(STEPS - 1, Math.floor(strength * STEPS))];
            group.glyphs.push(letter.id);
            group.positions.push({ x, y: baseline });
          }
        }
        x += letter.width + letter.after;
      }
    }
  }

  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(rect(0, 0, width, height));
  groups.forEach(({ glyphs, positions }, step) => {
    if (glyphs.length === 0) return;
    const strength = (step + 0.5) / STEPS;
    const brush = Skia.Paint();
    brush.setAntiAlias(true);
    brush.setColor(Skia.Color(color));
    // Lighter by colour at first, bolder by thickness from the middle on, as a letter alone can only cover so much paper.
    const faint = colored && !night ? 0.5 : 0.1;
    brush.setAlphaf(Math.min(1, faint + strength * 1.25));
    canvas.drawGlyphs(glyphs, positions, 0, 0, font, brush);
    const bold = Math.max(0, strength - 0.45) / 0.55;
    if (bold > 0) {
      brush.setStyle(PaintStyle.Stroke);
      // On black paper the letters must stay readable where the photo is brightest, so they swell less.
      brush.setStrokeWidth(size * (night ? 0.05 : 0.15) * bold);
      canvas.drawGlyphs(glyphs, positions, 0, 0, font, brush);
    }
  });
  return recorder.finishRecordingAsPicture();
}

/** Signs from the least to the most ink, the way computers drew pictures before they had any. */
const SIGNS = ' .:-=+*#%@';

/** The photo in signs, in even columns like an old computer screen: a fuller sign where the photo is brighter. */
export function writeCode({ small, typeface, width, height, line, color, adjust }: Letters): SkPicture {
  const size = line * 1.1;
  const font = Skia.Font(typeface, size);
  const ids = font.getGlyphIDs(SIGNS);
  const widths = font.getGlyphWidths(ids);
  const rows = Math.max(1, Math.round(height / line));
  const cols = Math.max(1, Math.round(width / (line * 0.68)));
  const cell = width / cols;
  const wanted = strengths(small, adjust, true, cols, rows, cols, height / line);
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(rect(0, 0, width, height));
  const places = ids.map(() => [] as SkPoint[]);
  for (let i = 0; i < cols * rows; i++) {
    const sign = Math.min(ids.length - 1, Math.floor(wanted[i] * ids.length));
    places[sign].push({ x: ((i % cols) + 0.5) * cell - widths[sign] / 2, y: (Math.floor(i / cols) + 0.5) * line + size * 0.35 });
  }
  places.forEach((positions, sign) => {
    if (sign === 0 || positions.length === 0) return;
    const brush = Skia.Paint();
    brush.setAntiAlias(true);
    brush.setColor(Skia.Color(color));
    brush.setAlphaf(0.35 + (0.65 * sign) / (ids.length - 1));
    canvas.drawGlyphs(
      positions.map(() => ids[sign]),
      positions,
      0,
      0,
      font,
      brush,
    );
  });
  return recorder.finishRecordingAsPicture();
}

/** Keeps what the app's font can draw, in capitals, so every letter fills its line. */
export function cleanLetters(input: string) {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9À-ÖØ-Þ&?!+#@.,'\- ]/g, '')
    .replace(/ {2,}/g, ' ')
    .replace(/^ /, '');
}
