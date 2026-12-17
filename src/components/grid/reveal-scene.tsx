import { Group, rect, Rect, type SkImage } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { AdjustedImage } from '@/components/editor/adjusted-image';
import { defaultAdjust, type Adjust } from '@/store/projects';

type Props = {
  drawing: SkImage;
  width: number;
  height: number;
  /** Applied to the revealed picture only; the drawing itself is shown as it was photographed. */
  adjust: Adjust;
  /** 0 shows the drawing, 1 the picture hidden in it; in between, the reveal has swept that far across. */
  progress: SharedValue<number>;
  /** Width of the sweeping edge, in the drawing's pixels. */
  edge: number;
};

/** The photographed negative drawing, with its colours turned back around from left to right. */
export function RevealScene({ drawing, width, height, adjust, progress, edge }: Props) {
  const clip = useDerivedValue(() => ({ x: 0, y: 0, width: width * progress.get(), height }), [width, height]);
  const edgeX = useDerivedValue(() => width * progress.get() - edge / 2, [width, edge]);
  // The edge is only there while it moves.
  const edgeOpacity = useDerivedValue(() => (progress.get() > 0 && progress.get() < 1 ? 1 : 0));
  return (
    <Group clip={rect(0, 0, width, height)}>
      <AdjustedImage image={drawing} width={width} height={height} adjust={defaultAdjust} />
      <Group clip={clip}>
        <AdjustedImage image={drawing} width={width} height={height} adjust={adjust} negative />
      </Group>
      <Rect x={edgeX} y={0} width={edge} height={height} color="#FFFFFF" opacity={edgeOpacity} />
    </Group>
  );
}

/** The drawing and the picture hidden in it, side by side, for sharing. */
export function BeforeAfterScene({ drawing, width, height, gap, adjust }: { drawing: SkImage; width: number; height: number; gap: number; adjust: Adjust }) {
  return (
    <Group>
      <Rect x={0} y={0} width={width * 2 + gap} height={height} color="#FFFFFF" />
      <AdjustedImage image={drawing} width={width} height={height} adjust={defaultAdjust} />
      <Group transform={[{ translateX: width + gap }]}>
        <AdjustedImage image={drawing} width={width} height={height} adjust={adjust} negative />
      </Group>
    </Group>
  );
}
