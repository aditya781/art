import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { brandViolet, fonts, makeStyles, radius, space, useColors } from '@/constants/theme';

import { StartOptions, type StartProps } from './start-options';

const WHITE = '#FFFFFF';
const CELL = 34;
/** Enough lines to cover the hero at any width; the card clips the rest. */
const RULES = Array.from({ length: 34 }, (_, i) => i * CELL);

type Props = StartProps & { wide: boolean; onPrivacy: () => void };

/**
 * The home screen without any drawings, for someone new and for someone who deleted them all. It says what the app is
 * for and lets them start right here, on about one screen of a phone.
 */
export function Welcome({ wide, onStart, onStyles, onPrivacy }: Props) {
  const colors = useColors();
  const styles = useStyles();

  return (
    <View style={styles.page}>
      <Animated.View entering={FadeInDown.duration(320)} style={styles.hero}>
        <LinearGradient colors={brandViolet} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {RULES.map((at) => (
            <View key={`v${at}`} style={[styles.ruleV, { left: at }]} />
          ))}
          {RULES.map((at) => (
            <View key={`h${at}`} style={[styles.ruleH, { top: at }]} />
          ))}
        </View>
        <View style={styles.heroText}>
          <AppText color={WHITE} style={[styles.heroTitle, wide && styles.heroTitleWide]}>
            Draw anything, one square at a time.
          </AppText>
          <AppText color={WHITE} style={styles.heroLead}>
            Get the proportions right, even on your first try.
          </AppText>
        </View>
        <Image source={require('@/assets/images/splash-art.png')} style={wide ? styles.heroArtWide : styles.heroArt} contentFit="contain" accessible={false} />
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(320).delay(80)} style={styles.section}>
        <AppText variant="title">Start a drawing</AppText>
        <StartOptions onStart={onStart} onStyles={onStyles} />
      </Animated.View>

      <Animated.View entering={FadeInDown.duration(320).delay(160)} style={styles.note}>
        <Ionicons name="lock-closed-outline" size={15} color={colors.textFaint} />
        <AppText variant="caption" color={colors.textFaint} style={styles.noteText}>
          Your photos and drawings stay on this device.{' '}
          <AppText variant="caption" color={colors.textDim} accessibilityRole="link" onPress={onPrivacy} style={styles.link}>
            Privacy policy
          </AppText>
        </AppText>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  // Narrower than the list of drawings, or the start card would be stretched out on a tablet.
  page: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: space.xl },
  section: { gap: space.md },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.lg,
    paddingLeft: space.xl,
    paddingRight: space.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: brandViolet[1],
  },
  ruleV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  ruleH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  heroText: { flex: 1, gap: space.xs },
  heroTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 29, letterSpacing: -0.5 },
  heroTitleWide: { fontSize: 34, lineHeight: 40 },
  heroArt: { width: 124, height: 124 },
  heroArtWide: { width: 190, height: 190 },
  heroLead: { fontSize: 14, lineHeight: 19, opacity: 0.88 },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  noteText: { flexShrink: 1 },
  link: { textDecorationLine: 'underline' },
}));
