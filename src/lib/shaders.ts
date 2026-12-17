import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

const source = `
uniform shader image;
uniform float brightness;
uniform float contrast;
uniform float saturation;
uniform float tones;
uniform float negative;

half4 main(float2 xy) {
  half4 c = image.eval(xy);
  // Turned around first, so the sliders change the picture the way it is seen.
  float3 rgb = mix(c.rgb, 1.0 - c.rgb, negative);
  float gain = 1.0 + contrast * (contrast > 0.0 ? 1.2 : 1.0);
  rgb = (rgb - 0.5) * gain + 0.5 + brightness * 0.5;
  float luma = dot(rgb, float3(0.2126, 0.7152, 0.0722));
  rgb = mix(float3(luma), rgb, 1.0 + saturation);
  rgb = clamp(rgb, 0.0, 1.0);
  if (tones > 1.5) {
    rgb = min(floor(rgb * tones), float3(tones - 1.0)) / (tones - 1.0);
  }
  return half4(rgb * c.a, c.a);
}`;

let effect: SkRuntimeEffect | null = null;

/** Negative, brightness, contrast, saturation and tone steps in one pass. Built on first use, after Skia has loaded on web. */
export function adjustEffect() {
  if (!effect) effect = Skia.RuntimeEffect.Make(source);
  if (!effect) throw new Error('Could not compile the image adjustment shader');
  return effect;
}

const linesSource = `
uniform shader image;
uniform shader surface;
uniform float threshold;
uniform float reach;
uniform float specks;
uniform float picked;
uniform float3 inkShift;
uniform float original;
uniform float4 color;

// OKLab, so a change of colour counts as much as a change of brightness, the way the eye sees it.
float3 oklab(float3 c) {
  float3 l = c * c;
  float3 lms = float3(
    0.4122215 * l.r + 0.5363325 * l.g + 0.0514460 * l.b,
    0.2119035 * l.r + 0.6806995 * l.g + 0.1073970 * l.b,
    0.0883025 * l.r + 0.2817188 * l.g + 0.6299787 * l.b);
  lms = pow(max(lms, 0.0), float3(0.3333333));
  return float3(
    0.2104543 * lms.x + 0.7936178 * lms.y - 0.0040720 * lms.z,
    1.9779985 * lms.x - 2.4285922 * lms.y + 0.4505937 * lms.z,
    0.0259040 * lms.x + 0.7827718 * lms.y - 0.8086758 * lms.z);
}

// How surely this spot is a mark, from 0 to 1: how far it stands out from the wall or paper right around it.
float mark(float2 xy) {
  float3 p = oklab(image.eval(xy).rgb);
  float3 s = oklab(surface.eval(xy).rgb);
  float3 d = p - s;
  float lift = d.x;
  // Brighter than a light surface without a change of colour is most likely glare, not a mark.
  if (lift > 0.0 && s.x > 0.62) lift *= 0.35;
  float m = smoothstep(threshold, threshold * 1.5, length(float3(lift, d.yz * 2.0)));
  if (picked > 0.5) {
    // Only marks that differ from the surface in the same way as the picked line. Shade scales that
    // difference without turning it, so the line still matches in shadow, while black, or the grey
    // edge of a black line, points another way than red does.
    float3 w = float3(1.0, 3.0, 3.0);
    float3 a = d * w;
    float3 b = inkShift * w;
    m *= smoothstep(0.82, 0.94, dot(a, b) / (length(a) * length(b) + 0.0001));
  }
  return m;
}

half4 main(float2 xy) {
  float m = mark(xy);
  if (m < 0.004) return half4(0.0);
  if (specks > 0.5) {
    // A line carries on past this spot in at least two directions; a speck of grain or dust does not.
    float around = 0.0;
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 0.3926991;
      around += step(0.5, mark(xy + float2(cos(a), sin(a)) * reach));
    }
    m *= smoothstep(0.5, 2.0, around);
  }
  float3 rgb = color.rgb;
  if (original > 0.5) {
    // The mark's own colour, pushed a little away from the surface so faint lines still read.
    float3 s = surface.eval(xy).rgb;
    rgb = clamp(s + (image.eval(xy).rgb - s) * 1.25, 0.0, 1.0);
  }
  float a = m * color.a;
  return half4(rgb * a, a);
}`;

let lines: SkRuntimeEffect | null = null;

/** Keeps the marks that stand out from the surface around them, in any colour, and makes everything else transparent. */
export function linesEffect() {
  if (!lines) lines = Skia.RuntimeEffect.Make(linesSource);
  if (!lines) throw new Error('Could not compile the line shader');
  return lines;
}

const surfaceSource = `
uniform shader photo;
uniform shader guess;
uniform float radius;
uniform float tolerance;

// The average colour around this spot, counting only pixels close to the current guess of the surface,
// so the marks on it do not pull the wall or paper colour towards their own.
half4 main(float2 xy) {
  float3 g = guess.eval(xy).rgb;
  float3 sum = float3(0.0);
  float total = 0.0;
  for (int i = -3; i <= 3; i++) {
    for (int j = -3; j <= 3; j++) {
      float2 o = float2(float(i), float(j)) * (radius / 3.0);
      float3 c = photo.eval(xy + o).rgb;
      float3 d = c - g;
      float w = exp(-dot(d, d) / tolerance - dot(o, o) / (radius * radius));
      sum += c * w;
      total += w;
    }
  }
  return half4(total > 0.0001 ? sum / total : g, 1.0);
}`;

let surface: SkRuntimeEffect | null = null;

/** One refining step of the surface estimate. */
export function surfaceEffect() {
  if (!surface) surface = Skia.RuntimeEffect.Make(surfaceSource);
  if (!surface) throw new Error('Could not compile the surface shader');
  return surface;
}
