import { useImage } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SourceSheet } from '@/components/editor/source-sheet';
import { artStyleIds, artStyles, ArtStyleCard, type ArtGroup, type ArtStyleInfo } from '@/components/home/art-styles';
import { AppText } from '@/components/ui/app-text';
import { Button, IconButton } from '@/components/ui/buttons';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { makeStyles, MaxContentWidth, radius, space, useColors, WideBreakpoint } from '@/constants/theme';
import { useFilterPreviews } from '@/hooks/use-filter-previews';
import { copyImage, deleteImage, imageUri, pickImage, type ImageSource } from '@/lib/images';
import { afterSheetCloses } from '@/lib/wait';
import { useProjects, type ImageAsset } from '@/store/projects';
import { toastError } from '@/store/toast';

const GAP = space.md;
const SAMPLE = require('@/assets/images/sample-face.jpg');

type Group = 'all' | ArtGroup;
const groups: { value: Group; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'easy', label: 'Easy' },
  { value: 'color', label: 'Colour' },
  { value: 'ink', label: 'One ink' },
];

/**
 * Every art style, each shown on the artist's own photo: the one picked here, or else that of their latest drawing. With
 * neither, a sample portrait stands in. Choosing a style explains it and goes on with that photo or another one.
 */
export default function ArtStylesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const createGrid = useProjects((s) => s.createGrid);
  // Looked up once: a drawing started from here must not change the photo under the artist's eyes on the way out.
  const [latest] = useState(() => {
    const drawings = useProjects.getState().projects.flatMap((p) => (p.kind === 'grid' ? [p] : []));
    return drawings.sort((a, b) => b.updatedAt - a.updatedAt)[0]?.image ?? null;
  });
  const [picked, setPicked] = useState<ImageAsset | null>(null);
  const [group, setGroup] = useState<Group>('all');
  const [chosen, setChosen] = useState<ArtStyleInfo | null>(null);
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);

  const photo = picked ?? latest;
  const image = useImage(photo ? imageUri(photo) : SAMPLE);
  const previews = useFilterPreviews(image, artStyleIds, true, 'large');
  const shown = artStyles.filter((style) => group === 'all' || style.groups.includes(group));

  // A photo picked only to look at the styles has no drawing to belong to, so it is removed on leaving.
  const unused = useRef<ImageAsset | null>(null);
  useEffect(
    () => () => {
      if (unused.current) deleteImage(unused.current);
    },
    [],
  );

  const pad = width >= WideBreakpoint ? space.xxl : space.lg;
  const contentWidth = Math.min(width - insets.left - insets.right, MaxContentWidth) - pad * 2;
  const columns = Math.max(2, Math.min(5, Math.floor((contentWidth + GAP) / (190 + GAP))));
  const cardWidth = Math.floor((contentWidth - GAP * (columns - 1)) / columns);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const changePhoto = async (source: ImageSource) => {
    setChanging(false);
    try {
      await afterSheetCloses();
      const next = await pickImage(source);
      if (!next) return;
      if (unused.current) deleteImage(unused.current);
      unused.current = next;
      setPicked(next);
    } catch (error) {
      toastError(error);
    }
  };

  const start = async (style: ArtStyleInfo, source: ImageSource | 'shown') => {
    setChosen(null);
    setBusy(true);
    try {
      await afterSheetCloses();
      let asset: ImageAsset | null;
      // A photo from a finished drawing was cropped back then; any other one opens on the crop screen.
      let crop = true;
      if (source !== 'shown') asset = await pickImage(source);
      else if (picked) {
        asset = picked;
        unused.current = null;
      } else {
        asset = latest && (await copyImage(latest));
        crop = false;
      }
      if (!asset) return;
      // Takes this screen's place, so going back from the editor leads to the home screen.
      router.replace({ pathname: '/grid/[id]', params: { id: createGrid(asset, style.id), ...(crop && { crop: '1' }) } });
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.bar, { paddingTop: insets.top + space.sm, paddingLeft: insets.left + pad, paddingRight: insets.right + pad }]}>
        <View style={[styles.barInner, { maxWidth: MaxContentWidth - pad * 2 }]}>
          <IconButton icon="chevron-back" label="Back" onPress={goBack} />
          <View style={styles.heading}>
            <AppText variant="heading">Art styles</AppText>
            <AppText variant="caption" dim numberOfLines={1}>
              {picked ? 'Shown on your photo' : latest ? 'Shown on your latest photo' : 'Shown on a sample photo'}
            </AppText>
          </View>
          <Button compact icon="image-outline" label={photo ? 'Change' : 'Try my photo'} onPress={() => setChanging(true)} />
        </View>
      </View>
      {/* Only the cards near the screen are mounted, so the list stays smooth however many styles there are. */}
      <FlatList
        key={columns}
        data={shown}
        numColumns={columns}
        keyExtractor={(style) => style.id}
        initialNumToRender={8}
        windowSize={5}
        columnWrapperStyle={styles.row}
        contentContainerStyle={{ alignSelf: 'center', width: contentWidth, paddingTop: space.lg, paddingBottom: insets.bottom + space.xxl, gap: GAP }}
        ListHeaderComponent={<Segmented options={groups} value={group} onChange={setGroup} />}
        renderItem={({ item }) => <ArtStyleCard style={item} width={cardWidth} preview={previews[item.id]} onPress={() => !busy && setChosen(item)} />}
      />

      <Sheet visible={chosen !== null} onClose={() => setChosen(null)} title={chosen?.title ?? ''} description={chosen?.how}>
        {chosen && (
          <>
            <View style={[styles.large, { height: Math.min(300, height * 0.34) }]}>
              {previews[chosen.id] && <Image source={{ uri: previews[chosen.id] }} contentFit="contain" style={StyleSheet.absoluteFill} />}
            </View>
            {photo && <Button variant="primary" tint={colors.grid} icon="checkmark" label="Use this photo" onPress={() => start(chosen, 'shown')} />}
            <View style={styles.actions}>
              <Button
                variant={photo ? 'secondary' : 'primary'}
                tint={colors.grid}
                icon="images-outline"
                label={photo ? 'Another photo' : 'Choose photo'}
                onPress={() => start(chosen, 'library')}
                style={styles.library}
              />
              <IconButton icon="camera-outline" label="Use the camera" size={48} onPress={() => start(chosen, 'camera')} />
            </View>
          </>
        )}
      </Sheet>
      <SourceSheet
        visible={changing}
        onClose={() => setChanging(false)}
        onPick={changePhoto}
        title="Try your photo"
        description="See every style on it before you choose one."
        tint={colors.grid}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  bar: { alignItems: 'center', paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  barInner: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md },
  heading: { flex: 1 },
  row: { gap: GAP },
  large: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceHigh },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  library: { flex: 1 },
}));
