import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Button, IconButton } from '@/components/ui/buttons';
import { makeStyles, radius, space } from '@/constants/theme';
import { exit } from '@/lib/motion';

type Props = { count: number; all: boolean; onAll: () => void; onDelete: () => void; onClose: () => void };

/** Takes the place of the new drawing button while drawings are being selected. */
export function SelectBar({ count, all, onAll, onDelete, onClose }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + space.lg }]}>
      <Animated.View entering={FadeInDown.duration(200)} exiting={exit(FadeOutDown.duration(140))} style={styles.bar}>
        <IconButton icon="close" label="Stop selecting" size={40} onPress={onClose} />
        <AppText variant="label" numberOfLines={1} style={styles.count}>
          {count === 0 ? 'Tap to select' : `${count} selected`}
        </AppText>
        <Button compact variant="ghost" label={all ? 'Clear' : 'Select all'} onPress={onAll} />
        <Button compact variant="danger" icon="trash-outline" label="Delete" disabled={count === 0} onPress={onDelete} />
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { position: 'absolute', left: space.lg, right: space.lg, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    boxShadow: `0 8px 24px ${colors.shadow}`,
  },
  count: { flex: 1, paddingLeft: space.xs },
}));
