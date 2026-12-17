import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { artStyles } from '@/components/home/art-styles';
import { AppText } from '@/components/ui/app-text';
import { makeStyles, onPhoto, radius, space } from '@/constants/theme';
import type { FilterPreviews } from '@/hooks/use-filter-previews';
import { tick } from '@/lib/haptics';
import type { GridMethod } from '@/store/projects';

/** Every filter in the order of the strip. A style added to the art styles list appears here by itself. */
export const filters: { id: GridMethod; title: string }[] = [{ id: 'grid', title: 'Original' }, ...artStyles.map(({ id, title }) => ({ id, title }))];
export const filterIds = filters.map(({ id }) => id);

const CIRCLE = 54;
const STEP = CIRCLE + 14;
const RING = CIRCLE + 12;
/** How long the strip must rest before its filter is applied, so swiping past a filter does not apply it. */
const REST_MS = 110;

/** Height the strip takes from the canvas, so the picture can make room for it. */
export const FILTER_STRIP = RING + 44;

type Props = { value: GridMethod; previews: FilterPreviews; photo: string; onChange: (filter: GridMethod) => void };

/** Filters as a row of circles that slides under a fixed ring. The one in the ring is applied, by swiping or by tapping it. */
export function FilterStrip({ value, previews, photo, onChange }: Props) {
  const styles = useStyles();
  const list = useRef<ScrollView>(null);
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [width, setWidth] = useState(0);
  const applied = Math.max(0, filterIds.indexOf(value));
  /** The circle in the ring right now, which runs ahead of the applied filter during a swipe. */
  const [inRing, setInRing] = useState(applied);

  useEffect(
    () => () => {
      if (rest.current) clearTimeout(rest.current);
    },
    [],
  );

  const onScroll = (x: number) => {
    const index = Math.min(filters.length - 1, Math.max(0, Math.round(x / STEP)));
    if (index !== inRing) {
      setInRing(index);
      tick();
    }
    if (rest.current) clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      if (filterIds[index] !== value) onChange(filterIds[index]);
    }, REST_MS);
  };

  return (
    <View style={styles.strip} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View pointerEvents="none" style={styles.name}>
        <AppText variant="label" color={onPhoto.text}>
          {filters[inRing].title}
        </AppText>
      </View>
      {width > 0 && (
        <View style={styles.track}>
          <ScrollView
            ref={list}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            decelerationRate="fast"
            scrollEventThrottle={16}
            contentOffset={{ x: applied * STEP, y: 0 }}
            onLayout={() => list.current?.scrollTo({ x: applied * STEP, animated: false })}
            onScroll={(e) => onScroll(e.nativeEvent.contentOffset.x)}
            contentContainerStyle={{ paddingHorizontal: (width - STEP) / 2 }}>
            {filters.map(({ id, title }, index) => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ selected: id === value }}
                accessibilityLabel={`${title} filter`}
                onPress={() => list.current?.scrollTo({ x: index * STEP, animated: true })}
                style={styles.slot}>
                <View style={styles.circle}>
                  <Image source={{ uri: previews[id] ?? photo }} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
          <View pointerEvents="none" style={[styles.ring, { left: (width - RING) / 2 }]} />
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  strip: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  name: { paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: onPhoto.chip },
  track: { alignSelf: 'stretch', height: RING, justifyContent: 'center' },
  slot: { width: STEP, height: RING, alignItems: 'center', justifyContent: 'center' },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, overflow: 'hidden', backgroundColor: onPhoto.chip },
  // A dark edge on both sides keeps the ring visible on a light canvas as well.
  ring: {
    position: 'absolute',
    top: 0,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    boxShadow: '0 0 0 1.5px rgba(12,12,15,0.55), inset 0 0 0 1.5px rgba(12,12,15,0.35)',
  },
}));
