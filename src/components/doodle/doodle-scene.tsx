import { FilterMode, Group, ImageShader, MipmapMode, Points, Rect, rect, Shader, Skia, type SkImage, type SkPoint } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';

import { AdjustedImage } from '@/components/editor/adjusted-image';
import { sceneColors } from '@/constants/theme';
import { inkShift, type Surface } from '@/lib/doodle-lines';
import { linesEffect } from '@/lib/shaders';
import type { Adjust, BlendId, LineSettings } from '@/store/projects';

/** The surface shown where the picture does not reach, chosen so the lines stay visible on it. */
const PAPER = '#FFFFFF';
const BOARD = '#17181C';
const LINEAR = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

type LinesProps = { image: SkImage; surface: Surface; width: number; height: number; lines: LineSettings };

/** Only the doodle marks, in their own colours or one colour, with the wall or paper removed. */
function DoodleLines({ image, surface, width, height, lines }: LinesProps) {
  const area = { x: 0, y: 0, width, height };
  return (
    <Rect x={0} y={0} width={width} height={height}>
      <Shader
        source={linesEffect()}
        uniforms={{
          threshold: 0.2 - lines.sensitivity * 0.17,
          reach: Math.max(2, Math.max(width, height) * 0.0035),
          specks: lines.specks ? 1 : 0,
          picked: lines.ink ? 1 : 0,
          inkShift: inkShift(lines.ink),
          original: lines.original ? 1 : 0,
          color: Array.from(Skia.Color(lines.color)),
        }}>
        <ImageShader image={image} fit="fill" tx="clamp" ty="clamp" rect={area} />
        <ImageShader image={surface.image} fit="fill" tx="clamp" ty="clamp" rect={area} sampling={LINEAR} />
      </Shader>
    </Rect>
  );
}

function isLight(color: string) {
  const [r, g, b] = Skia.Color(color);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6;
}

/** A plain ground the lines stand out on: dark under light marks, white under dark ones. */
function ground(lines: LineSettings, surface: Surface) {
  if (!lines.original) return isLight(lines.color) ? BOARD : PAPER;
  if (lines.ink) return isLight(lines.ink.line) ? BOARD : PAPER;
  return surface.dark ? BOARD : PAPER;
}

export type Handles = {
  corners: SharedValue<SkPoint[]>;
  /** The two ends of the bar on each side. */
  edges: SharedValue<SkPoint[]>;
  outline: SharedValue<SkPoint[]>;
  outlineWidth: SharedValue<number>;
  outerSize: SharedValue<number>;
  innerSize: SharedValue<number>;
  edgeOuter: SharedValue<number>;
  edgeInner: SharedValue<number>;
};

type Props = {
  doodle: SkImage;
  width: number;
  height: number;
  doodleAdjust: Adjust;
  reference: { image: SkImage; width: number; height: number } | null;
  refAdjust: Adjust;
  opacity: number;
  blend: BlendId;
  lines: LineSettings;
  /** Needed for lines only; until it is ready the photo is shown as it is. */
  surface: Surface | null;
  /** Maps the reference image onto its four corners in the doodle photo. */
  matrix: number[] | SharedValue<number[]>;
  handles?: Handles | null;
};

/** The doodle photo with the reference laid over it, drawn in the doodle photo's pixels. */
export function DoodleScene({ doodle, width, height, doodleAdjust, reference, refAdjust, opacity, blend, lines, surface, matrix, handles }: Props) {
  const clean = lines.on && surface;
  return (
    <Group>
      <Group clip={rect(0, 0, width, height)}>
        {clean ? (
          <Rect x={0} y={0} width={width} height={height} color={ground(lines, surface)} />
        ) : (
          <AdjustedImage image={doodle} width={width} height={height} adjust={doodleAdjust} />
        )}
        {reference && (
          <Group matrix={matrix}>
            <AdjustedImage
              image={reference.image}
              width={reference.width}
              height={reference.height}
              adjust={refAdjust}
              opacity={opacity}
              blendMode={clean ? 'srcOver' : blend}
            />
          </Group>
        )}
        {clean && <DoodleLines image={doodle} surface={surface} width={width} height={height} lines={lines} />}
      </Group>
      {reference && handles && (
        <>
          <Points points={handles.outline} mode="polygon" style="stroke" strokeWidth={handles.outlineWidth} color={sceneColors.handle} />
          <Points points={handles.edges} mode="lines" strokeCap="round" strokeWidth={handles.edgeOuter} color="#FFFFFF" />
          <Points points={handles.edges} mode="lines" strokeCap="round" strokeWidth={handles.edgeInner} color={sceneColors.handle} />
          <Points points={handles.corners} mode="points" strokeCap="round" strokeWidth={handles.outerSize} color="#FFFFFF" />
          <Points points={handles.corners} mode="points" strokeCap="round" strokeWidth={handles.innerSize} color={sceneColors.handle} />
        </>
      )}
    </Group>
  );
}
