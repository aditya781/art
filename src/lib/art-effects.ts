import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import type { ArtSettings } from '@/store/projects';

/**
 * The art styles that are drawn by a shader, so every slider moves smoothly and edges stay sharp at any zoom. Each
 * shader reads tones from its one child and takes `pixel`, the size of a screen pixel in image pixels, for soft edges.
 */

const luma = `
float luma(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }`;

const circlesSource = `
uniform shader photo;
uniform float2 center;
uniform float gap;
uniform float radius;
uniform float weight;
uniform float spiral;
uniform float4 ink;
uniform float pixel;
${luma}

float darkness(float2 xy) {
  // Averaged over the width of the line, so it swells smoothly instead of flickering with every detail.
  float o = gap * 0.3;
  float3 c = photo.eval(xy).rgb + photo.eval(xy + float2(o, 0.0)).rgb + photo.eval(xy - float2(o, 0.0)).rgb
    + photo.eval(xy + float2(0.0, o)).rgb + photo.eval(xy - float2(0.0, o)).rgb;
  return 1.0 - luma(c / 5.0);
}

half4 main(float2 xy) {
  float2 d = xy - center;
  float r = length(d);
  // Rings sit halfway into each step outwards. On a spiral that position moves out as it turns, so every ring runs into the next.
  float phase = spiral > 0.5 ? fract(atan(d.y, d.x) / 6.2831853 + 1.0) : 0.5;
  float line = (max(0.0, floor(r / gap - phase + 0.5)) + phase) * gap;
  if (line > radius) return half4(0.0);
  float2 onLine = r > 0.001 ? center + d / r * line : center;
  // Never quite gone, so there is always a line to follow.
  float halfWidth = gap * 0.5 * mix(0.08, weight, darkness(onLine));
  float a = clamp((halfWidth - abs(r - line)) / pixel + 0.5, 0.0, 1.0) * ink.a;
  return half4(ink.rgb * a, a);
}`;

const wavesSource = `
uniform shader photo;
uniform float gap;
uniform float swell;
uniform float span;
uniform float weight;
uniform float4 ink;
uniform float pixel;
${luma}

float darkness(float2 xy) {
  float o = gap * 0.3;
  float3 c = photo.eval(xy).rgb + photo.eval(xy + float2(o, 0.0)).rgb + photo.eval(xy - float2(o, 0.0)).rgb
    + photo.eval(xy + float2(0.0, o)).rgb + photo.eval(xy - float2(0.0, o)).rgb;
  return 1.0 - luma(c / 5.0);
}

half4 main(float2 xy) {
  float turn = xy.x * 6.2831853 / span;
  float shift = sin(turn) * swell;
  float line = (floor((xy.y - shift) / gap) + 0.5) * gap + shift;
  // Measured straight across the line, which is closer than straight up where the wave is steep.
  float slope = cos(turn) * swell * 6.2831853 / span;
  float away = abs(xy.y - line) / sqrt(1.0 + slope * slope);
  float halfWidth = gap * 0.5 * mix(0.07, weight, darkness(float2(xy.x, line)));
  float a = clamp((halfWidth - away) / pixel + 0.5, 0.0, 1.0) * ink.a;
  return half4(ink.rgb * a, a);
}`;

const popSource = `
uniform shader photo;
uniform float2 range;
uniform float4 paint0;
uniform float4 paint1;
uniform float4 paint2;
uniform float4 paint3;
uniform float pixel;
${luma}

float tone(float2 xy) { return clamp((luma(photo.eval(xy).rgb) - range.x) / (range.y - range.x), 0.0, 1.0); }

half4 main(float2 xy) {
  float t = tone(xy);
  // How fast the tone changes from one screen pixel to the next, to blend over exactly one of them at a border.
  float2 slope = float2(tone(xy + float2(pixel, 0.0)) - tone(xy - float2(pixel, 0.0)), tone(xy + float2(0.0, pixel)) - tone(xy - float2(0.0, pixel))) * 0.5;
  float soft = max(length(slope), 0.0005);
  float4 c = mix(paint0, paint1, clamp((t - 0.28) / soft + 0.5, 0.0, 1.0));
  c = mix(c, paint2, clamp((t - 0.52) / soft + 0.5, 0.0, 1.0));
  c = mix(c, paint3, clamp((t - 0.74) / soft + 0.5, 0.0, 1.0));
  return half4(c);
}`;

const dotsSource = `
uniform shader tones;
uniform float2 cell;
uniform float weight;
uniform float4 ink;
uniform float pixel;
${luma}

half4 main(float2 xy) {
  float2 middle = (floor(xy / cell) + 0.5) * cell;
  // The ink a dot lays down grows with the square of its size, so the size follows the root of how dark it should look.
  float size = sqrt(1.0 - luma(tones.eval(middle).rgb)) * min(cell.x, cell.y) * 0.5 * weight;
  if (size < min(cell.x, cell.y) * 0.06) return half4(0.0);
  float a = clamp((size - distance(xy, middle)) / pixel + 0.5, 0.0, 1.0) * ink.a;
  return half4(ink.rgb * a, a);
}`;

const cubesSource = `
uniform shader tones;
uniform float2 cell;
uniform float2 range;
uniform float pixel;
${luma}

half4 main(float2 xy) {
  float2 sticker = floor(xy / cell);
  float t = clamp((luma(tones.eval((sticker + 0.5) * cell).rgb) - range.x) / (range.y - range.x), 0.0, 1.0);
  // The five cube colours that run evenly from dark to light. Green is as dark as red and would only confuse the two.
  float3 c = float3(0.0, 0.275, 0.678);
  if (t >= 0.2) c = float3(0.769, 0.118, 0.227);
  if (t >= 0.4) c = float3(1.0, 0.43, 0.08);
  if (t >= 0.6) c = float3(1.0, 0.835, 0.0);
  if (t >= 0.8) c = float3(1.0);
  float2 inside = xy - sticker * cell;
  float2 cube = cell * 3.0;
  float2 inCube = xy - floor(xy / cube) * cube;
  float toSticker = min(min(inside.x, cell.x - inside.x), min(inside.y, cell.y - inside.y));
  float toCube = min(min(inCube.x, cube.x - inCube.x), min(inCube.y, cube.y - inCube.y));
  float size = min(cell.x, cell.y);
  float on = clamp((toSticker - size * 0.05) / pixel + 0.5, 0.0, 1.0) * clamp((toCube - size * 0.11) / pixel + 0.5, 0.0, 1.0);
  return half4(half3(mix(float3(0.05), c, on)), 1.0);
}`;

const pixelsSource = `
uniform shader tones;
uniform float2 cell;
uniform float beads;
uniform float pixel;

half4 main(float2 xy) {
  float2 middle = (floor(xy / cell) + 0.5) * cell;
  float3 c = tones.eval(middle).rgb;
  if (beads < 0.5) return half4(half3(c), 1.0);
  // A round bead with a hole, on white.
  float size = min(cell.x, cell.y) * 0.48;
  float away = distance(xy, middle);
  float on = clamp((size - away) / pixel + 0.5, 0.0, 1.0) * clamp((away - size * 0.3) / pixel + 0.5, 0.0, 1.0);
  return half4(half3(mix(float3(1.0), c, on)), 1.0);
}`;

const made = new Map<string, SkRuntimeEffect>();

/** Compiles a shader the first time it is used, after Skia has loaded on web. */
function effect(source: string) {
  let compiled = made.get(source);
  if (!compiled) {
    const next = Skia.RuntimeEffect.Make(source);
    if (!next) throw new Error('Could not compile an art style shader');
    made.set(source, next);
    compiled = next;
  }
  return compiled;
}

/** Colour sets for pop art, each from its darkest to its lightest. */
export const popColors = [
  ['#231446', '#E22C6E', '#FF9646', '#FFE296'],
  ['#0B1F4B', '#1363A6', '#3FC1C9', '#F5F1DA'],
  ['#14213D', '#D62828', '#FCBF49', '#F7F3E3'],
  ['#3A0CA3', '#F72585', '#4CC9F0', '#FFF3F8'],
  ['#16302B', '#2F6F4E', '#A3C95A', '#F6F0C8'],
  ['#111111', '#5A5A5A', '#AFAFAF', '#FFFFFF'],
];

const channels = (color: string) => Array.from(Skia.Color(color));

/** Space between one ring and the next, in image pixels. */
export const ringGap = (width: number, height: number, turns: number) => Math.min(width, height) / 2 / turns;

export type Uniforms = Record<string, number | number[]>;
export type ArtEffect = { source: SkRuntimeEffect; uniforms: Uniforms };

export const circlesArt = (width: number, height: number, art: ArtSettings): ArtEffect => ({
  source: effect(circlesSource),
  uniforms: {
    center: [width / 2, height / 2],
    gap: ringGap(width, height, art.turns),
    radius: art.round ? Math.min(width, height) / 2 : width + height,
    weight: art.weight,
    spiral: art.spiral ? 1 : 0,
    ink: channels(art.ink),
  },
});

export const wavesArt = (width: number, height: number, art: ArtSettings): ArtEffect => ({
  source: effect(wavesSource),
  uniforms: { gap: height / art.lines, swell: art.wave * width * 0.04, span: width / 2.5, weight: art.weight, ink: channels(art.ink) },
});

/** `range` is the darkest and lightest tone of the photo, so a pale photo uses every colour too. */
export function popArt(art: ArtSettings, range: number[]): ArtEffect {
  const [paint0, paint1, paint2, paint3] = (popColors[art.palette] ?? popColors[0]).map(channels);
  return { source: effect(popSource), uniforms: { range, paint0, paint1, paint2, paint3 } };
}

export const dotsArt = (cell: number[], art: ArtSettings): ArtEffect => ({ source: effect(dotsSource), uniforms: { cell, weight: art.weight, ink: channels(art.ink) } });

export const pixelsArt = (cell: number[], art: ArtSettings): ArtEffect => ({ source: effect(pixelsSource), uniforms: { cell, beads: art.beads ? 1 : 0 } });

/** Stickers along each side of a cube. */
export const STICKERS = 3;

export const cubesArt = (cell: number[], range: number[]): ArtEffect => ({ source: effect(cubesSource), uniforms: { cell, range } });
