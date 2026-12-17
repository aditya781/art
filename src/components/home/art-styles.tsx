import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { brandViolet, makeStyles, onPhoto, radius, space } from '@/constants/theme';
import type { ArtStyle } from '@/store/projects';

import { StylesArt } from './mode-art';

const WHITE = '#FFFFFF';

/** Groups to narrow the list down by. A style can be in several. */
export type ArtGroup = 'color' | 'ink' | 'easy';

export type ArtStyleInfo = {
  id: ArtStyle;
  title: string;
  /** One line on the card. */
  tagline: string;
  /** What happens to the photo, shown when choosing it. */
  how: string;
  /** How hard it is to copy by hand. */
  level: 'Easy' | 'Medium' | 'Detailed';
  groups: ArtGroup[];
};

/** Every art style, in the order shown on the art styles screen and in the filter strip. Add a new style here. */
export const artStyles: ArtStyleInfo[] = [
  {
    id: 'pop',
    title: 'Pop art',
    tagline: 'Four bold, flat colours',
    how: 'Your photo becomes a few simple shapes in four colours you choose. Outline them, then fill them in. A clear face with strong light works best.',
    level: 'Easy',
    groups: ['color', 'easy'],
  },
  {
    id: 'pixel',
    title: 'Pixel art',
    tagline: 'Little squares or beads',
    how: 'Your photo becomes little squares in a few of its own colours. Colour them in, or use it as a pattern for beads or cross-stitch.',
    level: 'Easy',
    groups: ['color', 'easy'],
  },
  {
    id: 'letter',
    title: 'Letter art',
    tagline: 'Written in your own words',
    how: 'Your photo is written out in a name or message you choose, in its own colours or in ink. A close-up face works best.',
    level: 'Detailed',
    groups: ['color', 'ink'],
  },
  {
    id: 'reverse',
    title: 'Reverse art',
    tagline: 'Draw it, then reveal it',
    how: 'Your photo turns into a negative to draw square by square. Then photograph your drawing and watch the real picture appear.',
    level: 'Medium',
    groups: ['ink'],
  },
  {
    id: 'cube',
    title: 'Cube art',
    tagline: 'A puzzle cube mosaic',
    how: 'Your photo is built from the colours of a puzzle cube, and the app counts how many cubes it takes. A close-up face works best.',
    level: 'Easy',
    groups: ['color', 'easy'],
  },
  {
    id: 'dot',
    title: 'Dot art',
    tagline: 'Nothing but dots',
    how: 'Your photo becomes rows of dots, big where it is dark and small where it is light. A close-up face works best.',
    level: 'Easy',
    groups: ['ink', 'easy'],
  },
  {
    id: 'circle',
    title: 'Circle art',
    tagline: 'Rings or one spiral',
    how: 'Your photo becomes rings, or one long spiral, that get thicker where it is dark. A close-up face with strong light works best.',
    level: 'Medium',
    groups: ['ink'],
  },
  {
    id: 'wave',
    title: 'Wave lines',
    tagline: 'Lines that swell',
    how: 'Your photo becomes wavy lines that get thicker where it is dark. A close-up face with strong light works best.',
    level: 'Medium',
    groups: ['ink'],
  },
];

export const artStyleIds = artStyles.map(({ id }) => id);

type CardProps = { style: ArtStyleInfo; width: number; preview?: string; onPress: () => void };

/** A photo in this style, edge to edge, so the style speaks for itself. */
export function ArtStyleCard({ style, width, preview, onPress }: CardProps) {
  const styles = useStyles();
  const { title, tagline, level } = style;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${title}. ${tagline}. ${level} to copy`} haptic scaleTo={0.97} onPress={onPress} style={[styles.card, { width, height: width * 1.16 }]}>
      {preview && <Image source={{ uri: preview }} contentFit="cover" transition={220} style={StyleSheet.absoluteFill} />}
      <LinearGradient colors={['rgba(12,12,15,0)', 'rgba(12,12,15,0.82)']} locations={[0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.level}>
        <AppText variant="caption" color={onPhoto.text}>
          {level}
        </AppText>
      </View>
      <View style={styles.text}>
        <AppText variant="heading" color={WHITE}>
          {title}
        </AppText>
        <AppText variant="caption" color={WHITE} numberOfLines={1} style={styles.tagline}>
          {tagline}
        </AppText>
      </View>
    </PressableScale>
  );
}

/** The way to the art styles screen from the home screen. */
export function ArtStylesLink({ onPress }: { onPress: () => void }) {
  const styles = useStyles();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Explore art styles" haptic scaleTo={0.98} onPress={onPress} style={styles.banner}>
      <LinearGradient colors={brandViolet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.bannerText}>
        <AppText variant="title" color={WHITE}>
          Art styles
        </AppText>
        <AppText variant="caption" color={WHITE} style={styles.bannerHint}>
          Turn a photo into circles, letters or a hidden picture
        </AppText>
        <View style={styles.explore}>
          <AppText variant="label" color={brandViolet[2]}>
            Explore
          </AppText>
          <Ionicons name="arrow-forward" size={15} color={brandViolet[2]} />
        </View>
      </View>
      <StylesArt />
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { justifyContent: 'flex-end', borderRadius: radius.lg, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  level: { position: 'absolute', left: space.sm, top: space.sm, paddingHorizontal: space.sm, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: onPhoto.chip },
  text: { padding: space.md, gap: 1 },
  tagline: { opacity: 0.85 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: brandViolet[1],
  },
  bannerText: { flex: 1, gap: 2 },
  bannerHint: { opacity: 0.88 },
  explore: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    height: 32,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: WHITE,
  },
}));
