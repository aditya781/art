import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { fonts, makeStyles, onPhoto, radius } from '@/constants/theme';
import { popColors } from '@/lib/art-effects';
import { methodOf, type Project } from '@/store/projects';

/** Ring sizes in points, enough to reach past the corners of the large card. */
const RINGS = Array.from({ length: 16 }, (_, i) => 22 + i * 26);
/** Enough letters to fill the large card on a phone; the card clips the rest. */
const LETTERS = 900;
const DOTS = '•'.repeat(LETTERS);
const WAVES = '~'.repeat(LETTERS);
/** Where the lines between cubes go, to past the edge of the large card. */
const LINES = Array.from({ length: 36 }, (_, i) => 28 + i * 28);
const FINE_LINES = Array.from({ length: 48 }, (_, i) => 12 + i * 12);

/**
 * Marks the photo of an art style drawing with that style: rings, the drawing's own letters, dots, colours and so on.
 * Plain views, because a list of drawings would otherwise need a canvas for every card.
 */
export function ArtOverlay({ project }: { project: Project }) {
  const styles = useStyles();
  const method = methodOf(project);
  if (project.kind !== 'grid' || method === 'grid') return null;

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.fill, method !== 'reverse' && styles.shade]}>
      {method === 'circle' && RINGS.map((size) => <View key={size} style={[styles.ring, { width: size, height: size }]} />)}
      {method === 'letter' && project.art && (
        <AppText color={LINE} style={styles.letters}>
          {project.art.text.repeat(Math.ceil(LETTERS / project.art.text.length))}
        </AppText>
      )}
      {method === 'dot' && (
        <AppText color={LINE} style={styles.dots}>
          {DOTS}
        </AppText>
      )}
      {method === 'wave' && (
        <AppText color={LINE} style={styles.waves}>
          {WAVES}
        </AppText>
      )}
      {method === 'cube' && LINES.map((at) => <View key={`v${at}`} style={[styles.cubeLine, { left: at, top: 0, bottom: 0, width: 2.5 }]} />)}
      {method === 'cube' && LINES.map((at) => <View key={`h${at}`} style={[styles.cubeLine, { top: at, left: 0, right: 0, height: 2.5 }]} />)}
      {method === 'pixel' && FINE_LINES.map((at) => <View key={`v${at}`} style={[styles.pixelLine, { left: at, top: 0, bottom: 0, width: 1 }]} />)}
      {method === 'pixel' && FINE_LINES.map((at) => <View key={`h${at}`} style={[styles.pixelLine, { top: at, left: 0, right: 0, height: 1 }]} />)}
      {method === 'pop' && (
        <View style={styles.tiles}>
          {(popColors[project.art?.palette ?? 0] ?? popColors[0]).map((color) => (
            <View key={color} style={[styles.tile, { backgroundColor: color }]} />
          ))}
        </View>
      )}
      {method === 'reverse' && (
        <>
          <View style={styles.half} />
          <View style={styles.divider} />
          <View style={styles.knob}>
            <Ionicons name="contrast" size={18} color={onPhoto.text} />
          </View>
        </>
      )}
    </View>
  );
}

const LINE = 'rgba(255,255,255,0.6)';

const useStyles = makeStyles(() => ({
  fill: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shade: { backgroundColor: 'rgba(12,12,15,0.28)' },
  ring: { position: 'absolute', borderRadius: radius.pill, borderWidth: 2.5, borderColor: LINE },
  letters: { ...StyleSheet.absoluteFill, fontFamily: fonts.bold, fontSize: 13, lineHeight: 16, letterSpacing: 3 },
  dots: { ...StyleSheet.absoluteFill, fontFamily: fonts.bold, fontSize: 26, lineHeight: 17, letterSpacing: 4 },
  waves: { ...StyleSheet.absoluteFill, fontFamily: fonts.bold, fontSize: 26, lineHeight: 15, letterSpacing: -2 },
  cubeLine: { position: 'absolute', backgroundColor: LINE },
  pixelLine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.45)' },
  tiles: { ...StyleSheet.absoluteFill, flexDirection: 'row', flexWrap: 'wrap', opacity: 0.5 },
  tile: { width: '50%', height: '50%' },
  half: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '50%', backgroundColor: 'rgba(12,12,15,0.6)' },
  divider: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#FFFFFF' },
  knob: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#17181C', alignItems: 'center', justifyContent: 'center' },
}));
