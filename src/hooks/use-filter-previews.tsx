import { drawAsImage, Group, ImageFormat, useTypeface, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { AdjustedImage } from '@/components/editor/adjusted-image';
import { ArtImage } from '@/components/grid/art-image';
import { computeGrid } from '@/lib/grid';
import { squarePhoto } from '@/lib/tones';
import { adjustFor, defaultAdjust, defaultArt, defaultGrid, type GridMethod } from '@/store/projects';

const letterFont = require('@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf');

/**
 * `source` is the size the photo is read at and `size` that of the finished preview. Details are coarser than in a real
 * drawing, as fine dots and letters would turn into plain grey: most of all in a circle the size of a fingertip.
 */
const qualities = {
  small: { source: 240, size: 168, detail: { turns: 10, perSquare: 4, dots: 3, pixels: 3, cubes: 1, smooth: 5, lines: 15 } },
  large: { source: 480, size: 480, detail: { turns: 26, perSquare: 8, dots: 6, pixels: 6, cubes: 2, smooth: 3.5, lines: 36 } },
};

export type FilterPreviews = Partial<Record<GridMethod, string>>;

/**
 * The artist's own photo in every filter, as small pictures. They are drawn once per photo and one after another, so
 * the screen stays smooth however many filters there are, and shown as plain images rather than a live canvas each.
 */
export function useFilterPreviews(image: SkImage | null, filters: readonly GridMethod[], wanted: boolean, quality: keyof typeof qualities = 'small'): FilterPreviews {
  const typeface = useTypeface(wanted ? letterFont : null);
  const [made, setMade] = useState<{ image: SkImage; previews: FilterPreviews } | null>(null);
  const finished = made?.image === image && Object.keys(made?.previews ?? {}).length === filters.length;

  useEffect(() => {
    if (!wanted || !image || !typeface || finished) return;
    let stopped = false;
    const draw = async () => {
      const { source, size, detail } = qualities[quality];
      const layout = computeGrid(source, source, { ...defaultGrid, cols: 6, square: true });
      const photo = squarePhoto(image, source);
      const previews: FilterPreviews = {};
      const k = size / source;
      for (const filter of filters) {
        const adjust = adjustFor(filter);
        const scene = (
          <Group transform={[{ scale: k }]}>
            {filter === 'grid' || filter === 'reverse' ? (
              <AdjustedImage image={photo} width={source} height={source} adjust={adjust} negative={filter === 'reverse'} />
            ) : (
              <ArtImage image={photo} width={source} height={source} adjust={adjust ?? defaultAdjust} art={{ ...defaultArt, ...detail, style: filter }} layout={layout} typeface={typeface} pixel={1 / k} />
            )}
          </Group>
        );
        const drawn = await drawAsImage(scene, { width: size, height: size });
        if (stopped) return;
        if (drawn) previews[filter] = `data:image/jpeg;base64,${drawn.encodeToBase64(ImageFormat.JPEG, 85)}`;
        setMade({ image, previews: { ...previews } });
      }
    };
    // A missing preview leaves the plain photo in its circle; the filter itself still works.
    draw().catch((error) => console.warn(error));
    return () => {
      stopped = true;
    };
  }, [wanted, image, typeface, filters, finished, quality]);

  return made && made.image === image ? made.previews : {};
}
