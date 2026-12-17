import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { IconButton } from '@/components/ui/buttons';
import { PressableScale } from '@/components/ui/pressable-scale';
import { makeStyles, onPhoto, radius, sceneColors, space, themes, useColors } from '@/constants/theme';
import { squaresDone } from '@/lib/grid';
import { imageUri } from '@/lib/images';
import { exit } from '@/lib/motion';
import { methodOf, type Project } from '@/store/projects';

import { ArtOverlay } from './art-overlay';

type Props = { project: Project; index: number; width: number; onOpen: () => void; onMore: () => void; onSelect: () => void; /** Whether the card is ticked while drawings are being selected, undefined when they are not. */ selected?: boolean };

export function timeAgo(timestamp: number) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)} d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const badges = {
  grid: { icon: 'grid-outline', label: 'Grid' },
  doodle: { icon: 'brush-outline', label: 'Doodle' },
  reverse: { icon: 'contrast-outline', label: 'Reverse' },
  pop: { icon: 'color-palette-outline', label: 'Pop art' },
  pixel: { icon: 'apps-outline', label: 'Pixels' },
  cube: { icon: 'cube-outline', label: 'Cubes' },
  dot: { icon: 'ellipse', label: 'Dots' },
  wave: { icon: 'water-outline', label: 'Waves' },
  circle: { icon: 'radio-button-on-outline', label: 'Circles' },
  letter: { icon: 'text-outline', label: 'Letters' },
} as const;

export function ProjectCard({ project, index, width, onOpen, onMore, onSelect, selected }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const grid = project.kind === 'grid';
  // The badge sits on a dark chip over the photo in both themes.
  const tint = grid ? themes.dark.grid : themes.dark.doodle;
  const selecting = selected !== undefined;
  const badge = badges[methodOf(project)];
  const squares = project.kind === 'grid' ? squaresDone(project) : null;
  const cover = grid ? project.image : project.doodle;

  return (
    <Animated.View entering={FadeInDown.duration(280).delay(Math.min(index, 8) * 45)} exiting={exit(FadeOut.duration(150))} layout={LinearTransition.duration(220)} style={{ width }}>
      <PressableScale
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked: selected } : undefined}
        accessibilityLabel={selecting ? project.name : `Open ${project.name}`}
        accessibilityHint={selecting ? undefined : 'Hold to select'}
        haptic={selecting}
        onPress={selecting ? onSelect : onOpen}
        // Kept while selecting too: if it went away during the hold that starts selecting, lifting the finger would
        // count as a tap and untick the card again.
        onLongPress={onSelect}
        style={styles.card}>
        <View style={styles.thumb}>
          <Image source={{ uri: imageUri(cover) }} contentFit="cover" transition={200} style={StyleSheet.absoluteFill} />
          <ArtOverlay project={project} />
          <View style={styles.badge}>
            <Ionicons name={badge.icon} size={12} color={tint} />
            <AppText variant="caption" color={tint}>
              {badge.label}
            </AppText>
          </View>
          {squares && squares.done > 0 && (
            <View style={styles.progress}>
              <View style={[styles.progressFill, { width: `${(squares.done / squares.total) * 100}%` }]} />
            </View>
          )}
          {selecting && (
            <View style={[styles.frame, selected && { borderColor: colors.accent }]}>
              <View style={[styles.tick, selected && { borderColor: colors.accent, backgroundColor: colors.accent }]}>
                {selected && <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
              </View>
            </View>
          )}
        </View>
        <View style={styles.meta}>
          <AppText variant="label" numberOfLines={1}>
            {project.name}
          </AppText>
          <AppText variant="caption" color={colors.textFaint}>
            {squares && squares.done > 0 ? `${squares.done} of ${squares.total} squares` : timeAgo(project.updatedAt)}
          </AppText>
        </View>
      </PressableScale>
      {/* A sibling of the card, not a child: a button inside a button is invalid on web. */}
      {!selecting && <IconButton icon="ellipsis-horizontal" label={`Options for ${project.name}`} size={32} background={onPhoto.chip} color={onPhoto.text} onPress={onMore} style={styles.more} />}
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: space.sm },
  thumb: { aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
  progress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: onPhoto.chip },
  progressFill: { height: 5, backgroundColor: sceneColors.done },
  badge: {
    position: 'absolute',
    left: space.sm,
    top: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: onPhoto.chip,
  },
  frame: { ...StyleSheet.absoluteFill, borderRadius: radius.lg, borderWidth: 3, borderColor: 'transparent' },
  // Where the options button was, so the thumb does not have to look for it.
  tick: {
    position: 'absolute',
    right: space.sm,
    top: space.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: onPhoto.text,
    backgroundColor: onPhoto.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: { position: 'absolute', right: space.sm, top: space.sm },
  meta: { gap: 2, paddingHorizontal: 2 },
}));
