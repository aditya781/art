import type { SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { measureSurface, type Surface } from '@/lib/doodle-lines';

/** The surface under the doodles, worked out once per photo and only while it is needed. Null until it is ready. */
export function useSurface(photo: SkImage | null, needed: boolean): Surface | null {
  const [measured, setMeasured] = useState<{ photo: SkImage; surface: Surface } | null>(null);
  const ready = !!photo && measured?.photo === photo;

  useEffect(() => {
    if (!photo || !needed || ready) return;
    // After this frame, so turning the option on shows the switch move before the work starts.
    const timer = setTimeout(() => {
      try {
        setMeasured({ photo, surface: measureSurface(photo) });
      } catch (error) {
        console.warn(error);
      }
    });
    return () => clearTimeout(timer);
  }, [photo, needed, ready]);

  return measured && measured.photo === photo ? measured.surface : null;
}
