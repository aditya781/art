import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button, IconButton } from '@/components/ui/buttons';
import { PressableScale } from '@/components/ui/pressable-scale';
import { makeStyles, radius, space, useColors } from '@/constants/theme';
import type { ImageSource } from '@/lib/images';
import type { Project } from '@/store/projects';

import { DoodleArt, GridArt, StylesArt } from './mode-art';

type Kind = Project['kind'];

export type StartProps = { onStart: (kind: Kind, source: ImageSource) => void; onStyles: () => void };

/**
 * Every way to start a drawing, in the new drawing sheet and on the empty home screen. The two grids, used most, share
 * one card and one pair of buttons. Art styles lead to their own screen.
 */
export function StartOptions({ onStart, onStyles }: StartProps) {
  const colors = useColors();
  const styles = useStyles();
  const [kind, setKind] = useState<Kind>('grid');
  return (
    <View style={styles.all}>
      <View style={styles.grids}>
        <View style={styles.choices}>
          <GridChoice title="Classic grid" text="Copy a photo square by square." art={<GridArt />} selected={kind === 'grid'} onSelect={() => setKind('grid')} />
          <GridChoice title="Doodle grid" text="Start with a photo of your doodles." art={<DoodleArt />} selected={kind === 'doodle'} onSelect={() => setKind('doodle')} />
        </View>
        <View style={styles.actions}>
          <Button
            variant="primary"
            tint={colors.grid}
            icon="images-outline"
            label={kind === 'grid' ? 'Choose photo' : 'Choose doodle photo'}
            onPress={() => onStart(kind, 'library')}
            style={styles.photo}
          />
          <IconButton icon="camera-outline" label="Use the camera" size={52} background={colors.surface} onPress={() => onStart(kind, 'camera')} />
        </View>
      </View>
      <Way title="Art styles" text="Circles, letters, hidden pictures and more." art={<StylesArt size={ART_WIDTH / 150} />} onPress={onStyles} />
    </View>
  );
}

function GridChoice({ title, text, art, selected, onSelect }: { title: string; text: string; art: ReactNode; selected: boolean; onSelect: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${text}`}
      haptic
      scaleTo={0.97}
      onPress={onSelect}
      style={[styles.choice, selected && { borderColor: colors.grid, backgroundColor: colors.surface }]}>
      {art}
      <View style={styles.choiceText}>
        <View style={styles.choiceTitle}>
          <AppText variant="heading" color={selected ? colors.text : colors.textDim} numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
            {title}
          </AppText>
          {selected && <Ionicons name="checkmark-circle" size={20} color={colors.grid} />}
        </View>
        <AppText variant="caption" dim>
          {text}
        </AppText>
      </View>
    </PressableScale>
  );
}

const ART_WIDTH = 88;

function Way({ title, text, art, onPress }: { title: string; text: string; art: ReactNode; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${title}. ${text}`} haptic scaleTo={0.98} onPress={onPress} style={styles.way}>
      <View style={styles.wayArt}>{art}</View>
      <View style={styles.text}>
        <AppText variant="heading">{title}</AppText>
        <AppText variant="caption" dim>
          {text}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </PressableScale>
  );
}

const useStyles = makeStyles((colors) => ({
  all: { gap: space.sm },
  grids: { gap: space.md, padding: space.sm, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surfaceHigh },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: { flex: 1, gap: space.sm, padding: space.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: 'transparent' },
  choiceText: { gap: 2 },
  // As tall as the tick, so the text does not shift when the choice changes.
  choiceTitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 22 },
  title: { flex: 1 },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  photo: { flex: 1, minHeight: 52 },
  way: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 76, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: colors.surfaceHigh },
  wayArt: { width: ART_WIDTH, alignItems: 'center' },
}));
