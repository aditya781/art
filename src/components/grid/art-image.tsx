import { FilterMode, Group, ImageShader, MipmapMode, Picture, Rect, rect, Shader, type SkImage, type SkTypeface } from '@shopify/react-native-skia';
import { useMemo, type ReactNode } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { circlesArt, cubesArt, dotsArt, pixelsArt, popArt, STICKERS, wavesArt, type ArtEffect, type Uniforms } from '@/lib/art-effects';
import type { GridLayout } from '@/lib/grid';
import { writeCode, writeLetters } from '@/lib/letter-art';
import { fewerColors } from '@/lib/pixels';
import { adjustEffect } from '@/lib/shaders';
import { shrinkPhoto, softenPhoto, toneImage, toneRange } from '@/lib/tones';
import type { Adjust, ArtSettings } from '@/store/projects';

const PAPER = '#FFFFFF';
const NIGHT = '#0B0B0E';
/** The green of old computer screens. */
const TERMINAL = '#4DFF88';
const LINEAR = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
const NEAREST = { filter: FilterMode.Nearest, mipmap: MipmapMode.None };

type Props = {
  image: SkImage;
  width: number;
  height: number;
  adjust: Adjust;
  art: ArtSettings;
  layout: GridLayout;
  typeface: SkTypeface | null;
  /** Size of one screen pixel in image pixels, which keeps edges smooth but sharp at any zoom. */
  pixel: number | SharedValue<number>;
};

const isNight = (art: ArtSettings) => art.style === 'letter' && art.look !== 'ink' && art.look !== 'colorOnWhite';

/** The photo redrawn in an art style, in place of the photo itself. */
export function ArtImage(props: Props) {
  const { width, height, art, typeface } = props;
  return (
    <Group clip={rect(0, 0, width, height)}>
      <Rect x={0} y={0} width={width} height={height} color={isNight(art) ? NIGHT : PAPER} />
      {art.style === 'pop' && <Pop {...props} />}
      {/* Keyed by style, so a change of filter starts afresh. The settings reach the shader through a shared value, which
          lags a moment behind: a new shader would first be given the settings of the old one, and stop the app. */}
      {(art.style === 'dot' || art.style === 'cube' || art.style === 'pixel') && <Cells key={art.style} {...props} />}
      {(art.style === 'circle' || art.style === 'wave') && <Lines key={art.style} {...props} />}
      {art.style === 'letter' && typeface && <Letters {...props} typeface={typeface} />}
    </Group>
  );
}

type DrawnProps = { effect: ArtEffect; width: number; height: number; children: ReactNode };

/** Fills the page with an art style shader, whose edges follow the zoom. */
function Drawn({ pixel, ...rest }: DrawnProps & Pick<Props, 'pixel'>) {
  if (typeof pixel === 'number') return <Filled {...rest} uniforms={{ ...rest.effect.uniforms, pixel }} />;
  return <Zoomed {...rest} pixel={pixel} />;
}

function Zoomed({ pixel, ...rest }: DrawnProps & { pixel: SharedValue<number> }) {
  const fixed = rest.effect.uniforms;
  const uniforms = useDerivedValue<Uniforms>(() => ({ ...fixed, pixel: pixel.get() }), [fixed, pixel]);
  return <Filled {...rest} uniforms={uniforms} />;
}

function Filled({ effect, width, height, uniforms, children }: DrawnProps & { uniforms: Uniforms | SharedValue<Uniforms> }) {
  return (
    <Rect x={0} y={0} width={width} height={height}>
      <Shader source={effect.source} uniforms={uniforms}>
        {children}
      </Shader>
    </Rect>
  );
}

/** The photo with the artist's brightness, contrast and other adjustments, for a shader to read. */
function Adjusted({ image, width, height, adjust }: Pick<Props, 'image' | 'width' | 'height' | 'adjust'>) {
  return (
    <Shader source={adjustEffect()} uniforms={{ ...adjust, negative: 0 }}>
      <ImageShader image={image} fit="fill" tx="clamp" ty="clamp" rect={{ x: 0, y: 0, width, height }} sampling={LINEAR} />
    </Shader>
  );
}

function Lines({ image, width, height, adjust, art, pixel }: Props) {
  const effect = art.style === 'wave' ? wavesArt(width, height, art) : circlesArt(width, height, art);
  return (
    <Drawn effect={effect} width={width} height={height} pixel={pixel}>
      <Adjusted image={image} width={width} height={height} adjust={adjust} />
    </Drawn>
  );
}

function Pop({ image, width, height, adjust, art, pixel }: Props) {
  const small = useMemo(() => shrinkPhoto(image), [image]);
  const soft = useMemo(() => softenPhoto(small, art.smooth * 1.2), [small, art.smooth]);
  const range = useMemo(() => toneRange(small, adjust), [small, adjust]);
  return (
    <Drawn effect={popArt(art, range)} width={width} height={height} pixel={pixel}>
      <Adjusted image={soft} width={width} height={height} adjust={adjust} />
    </Drawn>
  );
}

/** Dots, cubes and pixels: one tone for each cell, with whole cells in every grid square so it can be copied square by square. */
function Cells({ image, width, height, adjust, art, layout, pixel }: Props) {
  const small = useMemo(() => shrinkPhoto(image), [image]);
  const range = useMemo(() => toneRange(small, adjust), [small, adjust]);
  const perSquare = { cube: art.cubes * STICKERS, pixel: art.pixels, dot: art.dots }[art.style as 'cube' | 'pixel' | 'dot'];
  const cellW = layout.cellW / perSquare;
  const cellH = layout.cellH / perSquare;
  const cols = layout.cols * perSquare;
  const rows = Math.ceil(height / cellH - 1e-6);
  const colors = art.style === 'pixel' ? art.colors : 0;
  const averages = useMemo(() => toneImage(small, adjust, cols, rows, width / cellW, height / cellH), [small, adjust, cols, rows, width, height, cellW, cellH]);
  const tones = useMemo(() => (colors > 0 ? fewerColors(averages, colors) : averages), [averages, colors]);
  const cell = [cellW, cellH];
  const effect = art.style === 'cube' ? cubesArt(cell, range) : art.style === 'pixel' ? pixelsArt(cell, art) : dotsArt(cell, art);
  return (
    <Drawn effect={effect} width={width} height={height} pixel={pixel}>
      <ImageShader image={tones} fit="fill" tx="clamp" ty="clamp" rect={{ x: 0, y: 0, width: cols * cellW, height: rows * cellH }} sampling={NEAREST} />
    </Drawn>
  );
}

function Letters({ image, width, height, adjust, art, layout, typeface }: Props & { typeface: SkTypeface }) {
  const small = useMemo(() => shrinkPhoto(image), [image]);
  const { text, look } = art;
  const night = isNight(art);
  const colored = look === 'color' || look === 'colorOnWhite';
  const color = look === 'code' ? TERMINAL : night ? PAPER : look === 'ink' ? art.ink : NIGHT;
  const line = layout.cellH / art.perSquare;
  const picture = useMemo(
    () => (look === 'code' ? writeCode : writeLetters)({ small, typeface, width, height, line, text, color, night, colored, adjust }),
    [look, small, typeface, width, height, line, text, color, night, colored, adjust],
  );
  if (!colored) return <Picture picture={picture} />;
  // The photo is laid over the letters and kept only where there is one.
  return (
    <Group layer>
      <Picture picture={picture} />
      <Rect x={0} y={0} width={width} height={height} blendMode="srcIn">
        <Adjusted image={image} width={width} height={height} adjust={adjust} />
      </Rect>
    </Group>
  );
}
