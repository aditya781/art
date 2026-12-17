import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SourceSheet } from '@/components/editor/source-sheet';
import { ArtStylesLink } from '@/components/home/art-styles';
import { ContinueCard } from '@/components/home/continue-card';
import { HomeHeader } from '@/components/home/home-header';
import { NewDrawingButton } from '@/components/home/new-drawing-button';
import { NewDrawingSheet } from '@/components/home/new-drawing-sheet';
import { ProjectCard } from '@/components/home/project-card';
import { PrivacyPage } from '@/components/home/privacy-page';
import { SelectBar } from '@/components/home/select-bar';
import { SideMenu } from '@/components/home/side-menu';
import { RenameSheet } from '@/components/home/rename-sheet';
import { Welcome } from '@/components/home/welcome';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/buttons';
import { OptionRow } from '@/components/ui/option-row';
import { Segmented } from '@/components/ui/segmented';
import { Sheet } from '@/components/ui/sheet';
import { makeStyles, MaxContentWidth, radius, space, useColors, WideBreakpoint } from '@/constants/theme';
import { useHydrated } from '@/hooks/use-hydrated';
import { deleteImage, pickImage, type ImageSource } from '@/lib/images';
import { afterSheetCloses } from '@/lib/wait';
import { methodOf, projectImages, useProjects, type Project } from '@/store/projects';
import { toast, toastError } from '@/store/toast';

type Kind = Project['kind'];
/** Art styles share one filter, however many there are. */
type Filter = 'all' | Kind | 'art';
type Dialog = { type: 'new' | 'drawer' | 'deleteSelected' } | { type: 'privacy'; from: 'drawer' | 'home' } | { type: 'source'; kind: Kind } | { type: 'menu' | 'rename' | 'delete'; project: Project };

const GAP = space.md;

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'grid', label: 'Grid' },
  { value: 'doodle', label: 'Doodle' },
  { value: 'art', label: 'Art' },
];

const filterTitles = { grid: 'Classic grids', doodle: 'Doodle grids', art: 'Art styles' };

const emptyFilters = {
  grid: { text: 'No classic grid drawings yet.', action: 'Start a classic grid' },
  doodle: { text: 'No doodle grid drawings yet.', action: 'Start a doodle grid' },
  art: { text: 'No art style drawings yet.', action: 'Browse art styles' },
};

function filterOf(project: Project): Filter {
  const method = methodOf(project);
  return method === 'grid' || method === 'doodle' ? method : 'art';
}

export default function HomeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const hydrated = useHydrated();
  const projects = useProjects((s) => s.projects);
  const createGrid = useProjects((s) => s.createGrid);
  const createDoodle = useProjects((s) => s.createDoodle);
  const update = useProjects((s) => s.update);
  const remove = useProjects((s) => s.remove);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  /** The ticked drawings while selecting, null when not. */
  const [selected, setSelected] = useState<string[] | null>(null);
  const selecting = selected !== null;

  // The back button leaves selecting before it leaves the app.
  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelected(null);
      return true;
    });
    return () => subscription.remove();
  }, [selecting]);

  const wide = width >= WideBreakpoint;
  const pad = wide ? space.xxl : space.lg;
  const contentWidth = Math.min(width - insets.left - insets.right, MaxContentWidth) - pad * 2;
  const columns = Math.max(2, Math.min(6, Math.floor((contentWidth + GAP) / (164 + GAP))));
  const cardWidth = Math.floor((contentWidth - GAP * (columns - 1)) / columns);

  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt);
  const latest = sorted[0];
  const earlier = sorted.slice(1);
  // The latest drawing is already shown large above, so only a filter, which looks for something, lists it again.
  const shown = filter === 'all' ? earlier : sorted.filter((p) => filterOf(p) === filter);
  const close = () => setDialog(null);

  /** A new drawing opens on the crop screen, since a fresh photo usually needs it. */
  const open = (project: Pick<Project, 'kind' | 'id'>, isNew = false) => {
    setSelected(null);
    router.push({ pathname: project.kind === 'grid' ? '/grid/[id]' : '/doodle/[id]', params: { id: project.id, ...(isNew && { crop: '1' }) } });
  };

  const toggle = (id: string) => setSelected((ids) => (ids?.includes(id) ? ids.filter((other) => other !== id) : [...(ids ?? []), id]));

  const changeFilter = (next: Filter) => {
    setFilter(next);
    // Nothing out of sight may stay ticked, or it would be deleted along with the rest.
    setSelected((ids) => (ids ? [] : null));
  };

  const openStyles = () => {
    close();
    setSelected(null);
    router.push('/styles');
  };

  const start = async (kind: Kind, source: ImageSource) => {
    close();
    try {
      await afterSheetCloses();
      const image = await pickImage(source);
      if (!image) return;
      open({ kind, id: kind === 'grid' ? createGrid(image) : createDoodle(image) }, true);
    } catch (error) {
      toastError(error);
    }
  };

  const confirmDelete = (project: Project) => {
    projectImages(project).forEach(deleteImage);
    remove([project.id]);
    close();
    toast('Drawing deleted');
  };

  const confirmDeleteSelected = () => {
    const chosen = projects.filter((p) => selected?.includes(p.id));
    chosen.flatMap(projectImages).forEach(deleteImage);
    remove(chosen.map((p) => p.id));
    setSelected(null);
    close();
    toast(chosen.length === 1 ? 'Drawing deleted' : `${chosen.length} drawings deleted`);
  };

  if (!hydrated) return <View style={styles.root} />;

  return (
    <View style={styles.root}>
      <HomeHeader
        subtitle={latest ? `${sorted.length} ${sorted.length === 1 ? 'drawing' : 'drawings'}` : 'Drawing aid for artists'}
        sidePadding={pad}
        onMenu={() => setDialog({ type: 'drawer' })}
      />
      <ScrollView
        contentContainerStyle={{
          paddingTop: latest ? space.xl : space.lg,
          paddingBottom: insets.bottom + (latest ? 132 : space.xxl),
          paddingLeft: insets.left + pad,
          paddingRight: insets.right + pad,
          alignItems: 'center',
        }}>
        {latest ? (
          // Returning: the drawing in progress comes first.
          <View style={[styles.content, { maxWidth: MaxContentWidth - pad * 2 }]}>
            <Animated.View entering={FadeInDown.duration(300).delay(60)} style={styles.section}>
              <AppText variant="title">Pick up where you left off</AppText>
              <ContinueCard
                project={latest}
                height={wide ? 300 : 220}
                onOpen={() => open(latest)}
                onMore={() => setDialog({ type: 'menu', project: latest })}
              />
            </Animated.View>
            <Animated.View entering={FadeInDown.duration(300).delay(100)} style={styles.section}>
              <ArtStylesLink onPress={openStyles} />
            </Animated.View>
            {earlier.length > 0 && (
              <Animated.View entering={FadeInDown.duration(300).delay(140)} style={styles.section}>
                <View style={wide ? styles.sectionHeader : styles.section}>
                  <View style={[styles.sectionHeader, wide && styles.flex]}>
                    <AppText variant="title" style={styles.flex}>
                      {filter === 'all' ? 'Earlier drawings' : `${filterTitles[filter]} (${shown.length})`}
                    </AppText>
                    {shown.length > 0 && !selected && <Button compact variant="ghost" icon="checkmark-circle-outline" label="Select" onPress={() => setSelected([])} />}
                  </View>
                  <Segmented options={filters} value={filter} onChange={changeFilter} style={wide && styles.filter} />
                </View>
                {shown.length === 0 && filter !== 'all' ? (
                  <View style={styles.empty}>
                    <AppText dim style={styles.emptyText}>
                      {emptyFilters[filter].text}
                    </AppText>
                    <Button
                      icon={filter === 'art' ? 'color-palette-outline' : 'add'}
                      label={emptyFilters[filter].action}
                      onPress={() => (filter === 'art' ? openStyles() : setDialog({ type: 'source', kind: filter }))}
                    />
                  </View>
                ) : (
                  <View style={styles.grid}>
                    {shown.map((project, index) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        index={index}
                        width={cardWidth}
                        onOpen={() => open(project)}
                        onMore={() => setDialog({ type: 'menu', project })}
                        onSelect={() => toggle(project.id)}
                        selected={selected?.includes(project.id)}
                      />
                    ))}
                  </View>
                )}
              </Animated.View>
            )}
          </View>
        ) : (
          // First time: say what the app is for and offer one clear way in.
          <View style={[styles.content, { maxWidth: MaxContentWidth - pad * 2 }]}>
            <Welcome wide={wide} onStart={start} onStyles={openStyles} onPrivacy={() => setDialog({ type: 'privacy', from: 'home' })} />
          </View>
        )}
      </ScrollView>

      {latest && !selected && <NewDrawingButton onPress={() => setDialog({ type: 'new' })} />}
      {selected && (
        <SelectBar
          count={selected.length}
          all={shown.length > 0 && selected.length === shown.length}
          onAll={() => setSelected(selected.length === shown.length ? [] : shown.map((p) => p.id))}
          onDelete={() => setDialog({ type: 'deleteSelected' })}
          onClose={() => setSelected(null)}
        />
      )}

      <NewDrawingSheet visible={dialog?.type === 'new'} onClose={close} onStart={start} onStyles={openStyles} />
      {/* The policy opens over the menu it was reached from, and going back returns there. */}
      <SideMenu
        visible={dialog?.type === 'drawer' || (dialog?.type === 'privacy' && dialog.from === 'drawer')}
        covered={dialog?.type === 'privacy'}
        onClose={close}
        onPrivacy={() => setDialog({ type: 'privacy', from: 'drawer' })}
      />
      <PrivacyPage visible={dialog?.type === 'privacy'} onClose={() => setDialog(dialog?.type === 'privacy' && dialog.from === 'drawer' ? { type: 'drawer' } : null)} />

      <SourceSheet
        visible={dialog?.type === 'source' && dialog.kind === 'grid'}
        onClose={close}
        onPick={(source) => start('grid', source)}
        title="Classic grid"
        description="Choose the photo you want to draw."
        tint={colors.grid}
      />
      <SourceSheet
        visible={dialog?.type === 'source' && dialog.kind === 'doodle'}
        onClose={close}
        onPick={(source) => start('doodle', source)}
        title="Your doodle photo"
        description="First, a photo of the doodles you scribbled on your wall, canvas or paper. The picture you want to draw comes next."
        tint={colors.doodle}
        libraryLabel="Choose doodle photo"
        libraryHint="A photo of your doodles you already took"
        cameraLabel="Photograph your doodles"
        cameraHint="Straight on, with every doodle in view"
      />

      {dialog?.type === 'menu' && (
        <Sheet visible onClose={close} title={dialog.project.name}>
          <OptionRow icon="pencil-outline" title="Rename" tint={colors.text} onPress={() => setDialog({ type: 'rename', project: dialog.project })} />
          <OptionRow icon="trash-outline" title="Delete" tint={colors.danger} onPress={() => setDialog({ type: 'delete', project: dialog.project })} />
        </Sheet>
      )}
      {dialog?.type === 'rename' && (
        <RenameSheet
          name={dialog.project.name}
          onClose={close}
          onSave={(name) => {
            update(dialog.project.id, { name });
            close();
          }}
        />
      )}
      {dialog?.type === 'deleteSelected' && selected && (
        <Sheet
          visible
          onClose={close}
          title={selected.length === 1 ? 'Delete this drawing?' : `Delete ${selected.length} drawings?`}
          description="They and their settings will be removed from this device. Photos in your library are not touched.">
          <Button variant="danger" icon="trash-outline" label={selected.length === 1 ? 'Delete' : `Delete ${selected.length} drawings`} onPress={confirmDeleteSelected} />
          <Button variant="ghost" label="Keep them" onPress={close} />
        </Sheet>
      )}
      {dialog?.type === 'delete' && (
        <Sheet
          visible
          onClose={close}
          title="Delete this drawing?"
          description={`${dialog.project.name} and its settings will be removed from this device. Photos in your library are not touched.`}>
          <Button variant="danger" icon="trash-outline" label="Delete" onPress={() => confirmDelete(dialog.project)} />
          <Button variant="ghost" label="Keep it" onPress={close} />
        </Sheet>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { width: '100%', gap: space.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logo: { width: 30, height: 30, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  filter: { width: 280 },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  emptyText: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 54,
    paddingLeft: space.lg,
    paddingRight: space.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
  },
}));
