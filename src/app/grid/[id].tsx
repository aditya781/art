import { drawAsImage, Group, useFont, useImage, useTypeface } from '@shopify/react-native-skia';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';

import { AdjustControls } from '@/components/editor/adjust-controls';
import { AdjustedImage } from '@/components/editor/adjusted-image';
import { CropView, type CropRect } from '@/components/editor/crop-view';
import { EditorCanvas } from '@/components/editor/editor-canvas';
import { EditorShell, type EditorTab } from '@/components/editor/editor-shell';
import { KeepAwake } from '@/components/editor/keep-awake';
import { SourceSheet } from '@/components/editor/source-sheet';
import { FocusPanel, GridPanel, SizePanel, StylePanel } from '@/components/grid/grid-panels';
import { GridScene, type Cell } from '@/components/grid/grid-scene';
import { ArtPanel } from '@/components/grid/art-panel';
import { FILTER_STRIP, filterIds, FilterStrip } from '@/components/grid/filter-strip';
import { RevealPanel } from '@/components/grid/reveal-panel';
import { BeforeAfterScene, RevealScene } from '@/components/grid/reveal-scene';
import { AppText } from '@/components/ui/app-text';
import { Button, IconButton } from '@/components/ui/buttons';
import { OptionRow } from '@/components/ui/option-row';
import { Section } from '@/components/ui/section';
import { Sheet } from '@/components/ui/sheet';
import { space, useColors, withAlpha } from '@/constants/theme';
import { useFilterPreviews } from '@/hooks/use-filter-previews';
import { useHydrated } from '@/hooks/use-hydrated';
import { fitContent, useViewTransform } from '@/hooks/use-view-transform';
import { ringGap } from '@/lib/art-effects';
import { exportImage, type ExportAction } from '@/lib/export';
import { recordWin } from '@/lib/review';
import { cellKey, computeGrid } from '@/lib/grid';
import { success } from '@/lib/haptics';
import { cropImage, deleteImage, flipImage, imageUri, pickImage, rotateImage, type ImageSource } from '@/lib/images';
import { drawArea, formatLength, papers } from '@/lib/paper';
import { afterSheetCloses } from '@/lib/wait';
import { defaultArt, defaultDrawingAdjust, methodOf, useProjects, withFilter, type Adjust, type ArtSettings, type GridMethod, type GridProject, type GridSettings, type ImageAsset } from '@/store/projects';
import { toast, toastError, UserError } from '@/store/toast';

type TabKey = 'grid' | 'style' | 'image' | 'focus' | 'reveal' | 'art';

const tabs: EditorTab<TabKey>[] = [
  { key: 'grid', label: 'Grid', icon: 'grid', activeIcon: 'grid-large' },
  { key: 'style', label: 'Lines', icon: 'palette-outline', activeIcon: 'palette' },
  { key: 'image', label: 'Image', icon: 'image-edit-outline', activeIcon: 'image-edit' },
  { key: 'focus', label: 'Focus', icon: 'target', activeIcon: 'target-variant' },
];

const revealTab: EditorTab<TabKey> = { key: 'reveal', label: 'Reveal', icon: 'eye-outline', activeIcon: 'eye' };

const filterTab: EditorTab<TabKey> = { key: 'art', label: 'Filters', icon: 'star-four-points-outline', activeIcon: 'star-four-points' };

/** Longest side of exported art, which is drawn fresh at this size however small the photo is. */
const ART_SIDE = 2400;

/** Longest side of the before and after picture, within what every phone's GPU can draw. */
const PAIR_SIDE = 3000;

const labelFont = require('@expo-google-fonts/outfit/600SemiBold/Outfit_600SemiBold.ttf');
const letterFont = require('@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf');

export default function GridEditorScreen() {
  const colors = useColors();
  // `crop` is set when the photo was picked a moment ago, which is when cropping is wanted most.
  const { id, crop } = useLocalSearchParams<{ id: string; crop?: string }>();
  const hydrated = useHydrated();
  const project = useProjects((s) => s.projects.find((p) => p.id === id));

  if (!hydrated) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  if (!project || project.kind !== 'grid') return <Redirect href="/" />;
  return <GridEditor project={project} imported={crop === '1'} />;
}

function GridEditor({ project, imported }: { project: GridProject; imported: boolean }) {
  const colors = useColors();
  const update = useProjects((s) => s.update);
  const { id, grid, adjust, done, negative = false } = project;
  // A setting added to a style later is missing on drawings saved before it.
  const art = project.art && { ...defaultArt, ...project.art };
  const drawing = project.drawing ?? null;
  const drawingAdjust = project.drawingAdjust ?? defaultDrawingAdjust;
  const { width: W, height: H } = project.image;

  const image = useImage(imageUri(project.image));
  const drawingImage = useImage(drawing ? imageUri(drawing) : null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [tab, setTab] = useState<TabKey>(art ? 'art' : 'grid');
  // A drawing made earlier is already set up, so it opens with the picture large and the settings tucked away.
  const [reopened] = useState(() => Date.now() - project.createdAt > 60_000);
  const [locked, setLocked] = useState(false);
  const [focus, setFocus] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<'export' | 'replace' | 'drawing' | 'crop' | null>(null);
  const [cropping, setCropping] = useState<'photo' | 'drawing' | null>(imported ? 'photo' : null);
  /** The crop screen opened by itself for a photo that was just picked. */
  const [justPicked, setJustPicked] = useState(imported);
  const [imageOnly, setImageOnly] = useState(false);
  /** Settings of the last art style, so that going back to the original for a moment does not lose them. */
  const [lastArt, setLastArt] = useState(art);
  const [revealed, setRevealed] = useState(false);
  const revealProgress = useSharedValue(0);

  const layout = computeGrid(W, H, grid);
  // The filter strip lies over the bottom of the canvas, so the picture moves up to stay in full view.
  const strip = tab === 'art' && !locked && !imageOnly;
  const fit = fitContent(size.width, Math.max(1, size.height - (strip ? FILTER_STRIP : 0)), W, H);
  // Reverse art, once the finished drawing has been photographed: the canvas shows it instead of the grid.
  const revealing = tab === 'reveal' && negative && drawing !== null;
  const revealFit = drawing ? fitContent(size.width, size.height, drawing.width, drawing.height) : fit;
  const focusing = tab === 'focus' && focus !== null;
  const labelSize = Math.max(6, Math.round(Math.min(layout.cellW, layout.cellH) * 0.2));
  const font = useFont(labelFont, labelSize);
  const typeface = useTypeface(art?.style === 'letter' ? letterFont : null);

  const selectCell = (cell: Cell) => {
    setFocus(cell);
    view.zoomTo({
      x: fit.x + layout.xs[cell.col] * fit.scale,
      y: fit.y + layout.ys[cell.row] * fit.scale,
      width: layout.cellW * fit.scale,
      height: Math.min(layout.cellH, H - layout.ys[cell.row]) * fit.scale,
    });
  };

  const onTap = (x: number, y: number) => {
    const col = Math.floor((x - fit.x) / fit.scale / layout.cellW);
    const row = Math.floor((y - fit.y) / fit.scale / layout.cellH);
    if (col >= 0 && col < layout.cols && row >= 0 && row < layout.rows) selectCell({ col, row });
  };

  const view = useViewTransform({ width: size.width, height: size.height, enabled: !locked, onTap: tab === 'focus' ? onTap : undefined });
  const lineWidth = grid.lineWidth;
  const fitScale = fit.scale;
  // Only the shared value may be captured here: the whole `view` object holds gestures, which cannot cross to the UI thread.
  const viewScale = view.scale;
  const strokeWidth = useDerivedValue(() => lineWidth / (fitScale * viewScale.get()), [lineWidth, fitScale]);

  const pixel = useDerivedValue(() => 1 / (fitScale * viewScale.get()), [fitScale]);

  const setGrid = (patch: Partial<GridSettings>) => {
    update(id, { grid: { ...grid, ...patch } });
    // Cells no longer line up once the grid changes shape.
    if (focus && ('cols' in patch || 'rows' in patch || 'square' in patch)) exitFocus();
  };
  const setAdjust = (patch: Partial<Adjust>) => update(id, { adjust: { ...adjust, ...patch } });

  const setArt = (patch: Partial<ArtSettings>) => art && update(id, { art: { ...art, ...patch } });

  const previews = useFilterPreviews(image, filterIds, tab === 'art');
  const setFilter = (next: GridMethod) => {
    if (art) setLastArt(art);
    update(id, withFilter(project, next, art ?? lastArt));
  };

  const exitFocus = () => {
    setFocus(null);
    view.reset();
  };

  const changeTab = (next: TabKey) => {
    if (tab === 'focus' && next !== 'focus' && focus) exitFocus();
    if ((next === 'reveal') !== (tab === 'reveal')) view.reset();
    setTab(next);
  };

  const cellAt = (index: number): Cell => {
    const total = layout.cols * layout.rows;
    const wrapped = ((index % total) + total) % total;
    return { col: wrapped % layout.cols, row: Math.floor(wrapped / layout.cols) };
  };
  const indexOf = (cell: Cell) => cell.row * layout.cols + cell.col;

  const startFocus = () => {
    const total = layout.cols * layout.rows;
    let index = 0;
    while (index < total - 1 && done.includes(cellKey(cellAt(index).col, cellAt(index).row))) index++;
    selectCell(cellAt(index));
  };

  const toggleDone = () => {
    if (!focus) return;
    const key = cellKey(focus.col, focus.row);
    if (done.includes(key)) {
      update(id, { done: done.filter((k) => k !== key) });
      return;
    }
    success();
    update(id, { done: [...done, key] });
    if (negative && done.length + 1 === layout.cols * layout.rows) {
      changeTab('reveal');
      toast('Every square is done. Time for the reveal!');
      return;
    }
    selectCell(cellAt(indexOf(focus) + 1));
  };

  const replaceImage = async (work: () => Promise<ImageAsset | null>) => {
    setBusy(true);
    try {
      const next = await work();
      if (next) {
        update(id, { image: next, done: [] });
        setFocus(null);
        view.reset();
      }
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };

  const showReveal = (on: boolean) => {
    setRevealed(on);
    revealProgress.set(withTiming(on ? 1 : 0, { duration: on ? 1800 : 400, easing: Easing.inOut(Easing.cubic) }));
  };

  const setDrawingAdjust = (patch: Partial<Adjust>) => {
    update(id, { drawingAdjust: { ...drawingAdjust, ...patch } });
    // The sliders only change the revealed picture, so it has to be on screen.
    if (!revealed) showReveal(true);
  };

  /** Stores a new photo of the drawing, hidden again so it can be revealed. */
  const replaceDrawing = async (work: () => Promise<ImageAsset | null>) => {
    setBusy(true);
    try {
      const next = await work();
      if (!next) return false;
      update(id, { drawing: next });
      setRevealed(false);
      revealProgress.set(0);
      view.reset();
      return true;
    } catch (error) {
      toastError(error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pickDrawing = async (source: ImageSource) => {
    setSheet(null);
    await afterSheetCloses();
    const picked = await replaceDrawing(async () => {
      const next = await pickImage(source);
      if (next && drawing) deleteImage(drawing);
      return next;
    });
    // A photo of a drawing nearly always has some table around it.
    if (picked) setCropping('drawing');
  };

  const cropDrawing = (area: CropRect) => {
    setCropping(null);
    if (!drawing || (area.width === drawing.width && area.height === drawing.height)) return;
    replaceDrawing(() => cropImage(drawing, area));
  };

  const paper = papers.find((p) => p.id === grid.paper) ?? papers[1];
  const paperW = paper.id === 'custom' ? grid.customW : paper.w;
  const paperH = paper.id === 'custom' ? grid.customH : paper.h;
  const paperShape = { key: 'paper', label: paper.id === 'custom' ? 'Your paper' : `${paper.label} paper`, ratio: Math.min(paperW, paperH) / Math.max(paperW, paperH) };

  const drawn = drawArea(paperW, paperH, W, H);
  const cubeCount = art ? layout.cols * art.cubes * Math.ceil((H / layout.cellH) * art.cubes - 1e-6) : 0;
  const ringSpace = art ? formatLength((ringGap(W, H, art.turns) / W) * drawn.w, grid.unit) : '';

  const cropPhoto = () => {
    setSheet(null);
    setJustPicked(false);
    setCropping('photo');
  };
  /** Cropping moves the squares, so finished ones are lost. That is worth a question first. */
  const askCrop = () => (done.length > 0 ? setSheet('crop') : cropPhoto());

  const applyCrop = (area: CropRect) => {
    setCropping(null);
    if (area.width === W && area.height === H) return;
    replaceImage(async () => {
      const next = await cropImage(project.image, area);
      // A new drawing starts with more columns for a wide photo, and the crop may have turned it upright or wide.
      // A column count the artist chose is left alone.
      const columnsFor = (wide: boolean) => (wide ? 8 : 6);
      const cols = columnsFor(next.width > next.height);
      if (justPicked && grid.cols === columnsFor(W > H) && grid.cols !== cols) update(id, { grid: { ...grid, cols } });
      return next;
    });
  };

  const pickReplacement = async (source: ImageSource) => {
    setSheet(null);
    await afterSheetCloses();
    await replaceImage(async () => {
      const next = await pickImage(source);
      if (next) {
        deleteImage(project.image);
        setJustPicked(true);
        setCropping('photo');
      }
      return next;
    });
  };

  const runExport = async (action: ExportAction, plain = false) => {
    setSheet(null);
    if (!image) return;
    setBusy(true);
    try {
      await afterSheetCloses();
      const k = art ? Math.max(1, ART_SIDE / Math.max(W, H)) : 1;
      const scene = (
        <Group transform={[{ scale: k }]}>
          <GridScene
            image={image}
            width={W}
            height={H}
            adjust={adjust}
            negative={negative}
            grid={grid}
            layout={layout}
            strokeWidth={lineWidth / fitScale}
            font={font}
            labelSize={labelSize}
            art={art}
            typeface={typeface}
            pixel={1 / k}
            plain={plain || grid.hidden}
          />
        </Group>
      );
      const rendered = await drawAsImage(scene, { width: Math.round(W * k), height: Math.round(H * k) });
      if (!rendered) throw new UserError('Could not make the image', 'Please try again.');
      toast(await exportImage(rendered, action, art ? `${art.style}-art` : 'grid'));
      recordWin();
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };

  const exportReveal = async (action: ExportAction, pair: boolean) => {
    setSheet(null);
    if (!drawing || !drawingImage) return;
    setBusy(true);
    try {
      await afterSheetCloses();
      const gap = pair ? Math.round(drawing.width * 0.02) : 0;
      const fullW = pair ? drawing.width * 2 + gap : drawing.width;
      const k = Math.min(1, PAIR_SIDE / Math.max(fullW, drawing.height));
      const scene = (
        <Group transform={[{ scale: k }]}>
          {pair ? (
            <BeforeAfterScene drawing={drawingImage} width={drawing.width} height={drawing.height} gap={gap} adjust={drawingAdjust} />
          ) : (
            <AdjustedImage image={drawingImage} width={drawing.width} height={drawing.height} adjust={drawingAdjust} negative />
          )}
        </Group>
      );
      const rendered = await drawAsImage(scene, { width: Math.round(fullW * k), height: Math.round(drawing.height * k) });
      if (!rendered) throw new UserError('Could not make the image', 'Please try again.');
      toast(await exportImage(rendered, action, pair ? 'before-after' : 'reverse-art'));
      recordWin();
    } catch (error) {
      toastError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {Platform.OS !== 'web' && <KeepAwake />}
      <EditorShell
        title={project.name}
        accent={colors.grid}
        tabs={negative ? [filterTab, ...tabs, revealTab] : [filterTab, ...tabs]}
        tab={tab}
        onTab={changeTab}
        locked={locked}
        onLock={setLocked}
        onBack={() => router.back()}
        onExport={() => setSheet('export')}
        startCollapsed={reopened}
        busy={busy || !image || (revealing && !drawingImage)}
        onImageOnly={setImageOnly}
        tools={
          image && tab !== 'focus' && (tab !== 'reveal' || revealing) ? (
            <IconButton
              icon="crop-outline"
              label={revealing ? 'Crop drawing photo' : 'Crop photo'}
              size={44}
              background={withAlpha(colors.surface, 0.94)}
              onPress={revealing ? () => setCropping('drawing') : askCrop}
            />
          ) : undefined
        }
        overlay={image && strip ? <FilterStrip value={methodOf(project) as GridMethod} previews={previews} photo={imageUri(project.image)} onChange={setFilter} /> : undefined}
        canvas={
          <EditorCanvas gesture={view.gesture} onWheel={view.zoomAt} onSize={setSize}>
            {revealing && drawingImage && size.width > 0 && (
              <Group transform={view.transform}>
                <Group transform={[{ translateX: revealFit.x }, { translateY: revealFit.y }, { scale: revealFit.scale }]}>
                  <RevealScene
                    drawing={drawingImage}
                    width={drawing.width}
                    height={drawing.height}
                    adjust={drawingAdjust}
                    progress={revealProgress}
                    edge={3 / revealFit.scale}
                  />
                </Group>
              </Group>
            )}
            {!revealing && image && size.width > 0 && (
              <Group transform={view.transform}>
                <Group transform={[{ translateX: fit.x }, { translateY: fit.y }, { scale: fit.scale }]}>
                  <GridScene
                    image={image}
                    width={W}
                    height={H}
                    adjust={adjust}
                    negative={negative}
                    art={art}
                    typeface={typeface}
                    pixel={pixel}
                    grid={grid}
                    layout={layout}
                    strokeWidth={strokeWidth}
                    font={font}
                    labelSize={labelSize}
                    plain={grid.hidden && tab !== 'focus'}
                    done={tab === 'focus' ? done : undefined}
                    focus={focusing ? focus : null}
                  />
                </Group>
              </Group>
            )}
          </EditorCanvas>
        }>
        {tab === 'art' && !art && (
          <Section title={negative ? 'Reverse art' : 'Filters'}>
            <AppText dim>
              {negative
                ? 'Draw the photo with its lights and darks swapped. When you are done, photograph your drawing in the Reveal tab and watch the real picture appear.'
                : 'Swipe the circles or tap one to change how your photo looks. Your grid and finished squares stay as they are.'}
            </AppText>
          </Section>
        )}
        {tab === 'art' && art && <ArtPanel key={art.style} art={art} ringSpace={ringSpace} cubeCount={cubeCount} onChange={setArt} />}
        {tab === 'grid' && (
          <>
            <GridPanel grid={grid} layout={layout} onChange={setGrid} />
            <SizePanel grid={grid} layout={layout} image={project.image} onChange={setGrid} />
          </>
        )}
        {tab === 'style' && <StylePanel grid={grid} onChange={setGrid} />}
        {tab === 'image' && (
          <>
            <AdjustControls value={adjust} onChange={setAdjust} tint={colors.grid} />
            <Section title="Photo">
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button compact icon="crop-outline" label="Crop" onPress={askCrop} style={{ flex: 1 }} />
                <Button compact icon="refresh-outline" label="Rotate" onPress={() => replaceImage(() => rotateImage(project.image))} style={{ flex: 1 }} />
                <Button compact icon="swap-horizontal" label="Flip" onPress={() => replaceImage(() => flipImage(project.image))} style={{ flex: 1 }} />
              </View>
              <Button compact variant="ghost" icon="image-outline" label="Replace photo" onPress={() => setSheet('replace')} />
            </Section>
          </>
        )}
        {tab === 'focus' && (
          <FocusPanel
            layout={layout}
            focus={focus}
            done={done}
            isDone={!!focus && done.includes(cellKey(focus.col, focus.row))}
            onStart={startFocus}
            onStep={(delta) => focus && selectCell(cellAt(indexOf(focus) + delta))}
            onToggleDone={toggleDone}
            onExit={exitFocus}
            onClear={() => update(id, { done: [] })}
          />
        )}
        {tab === 'reveal' && (
          <RevealPanel
            hasDrawing={drawing !== null}
            revealed={revealed}
            adjust={drawingAdjust}
            onPick={pickDrawing}
            onReveal={showReveal}
            onAdjust={setDrawingAdjust}
            onCrop={() => setCropping('drawing')}
            onReplace={() => setSheet('drawing')}
          />
        )}
      </EditorShell>

      <Sheet
        visible={sheet === 'crop'}
        onClose={() => setSheet(null)}
        title="Crop this photo?"
        description={`Cropping moves the squares, so the ${done.length} you have finished will be cleared.`}>
        <Button variant="danger" icon="crop-outline" label="Crop and clear" onPress={cropPhoto} />
        <Button variant="ghost" label="Keep my progress" onPress={() => setSheet(null)} />
      </Sheet>

      <Sheet visible={sheet === 'export' && revealing} onClose={() => setSheet(null)} title="Export" description="Share the picture hidden in your drawing, alone or next to the drawing itself.">
        <OptionRow
          icon="copy-outline"
          title={Platform.OS === 'web' ? 'Download before and after' : 'Share before and after'}
          hint="Your drawing and the revealed picture, side by side"
          tint={colors.grid}
          onPress={() => exportReveal(Platform.OS === 'web' ? 'save' : 'share', true)}
        />
        {Platform.OS !== 'web' && (
          <OptionRow icon="download-outline" title="Save before and after" hint="Keeps a copy in your photo library" tint={colors.grid} onPress={() => exportReveal('save', true)} />
        )}
        <OptionRow
          icon="image-outline"
          title={Platform.OS === 'web' ? 'Download revealed picture' : 'Save revealed picture'}
          hint="Only the picture, without your drawing"
          tint={colors.grid}
          onPress={() => exportReveal('save', false)}
        />
      </Sheet>

      <Sheet visible={sheet === 'export' && !revealing} onClose={() => setSheet(null)} title="Export" description={art ? 'Print it to trace, or share the finished look. With the grid, it is ready to copy square by square.' : grid.hidden ? 'The photo at full resolution, without a grid.' : 'The photo with its grid at full resolution, ready to print or keep on a second screen.'}>
        {art && Platform.OS !== 'web' && (
          <>
            <OptionRow icon="sparkles-outline" title="Share artwork" hint="Without the grid" tint={colors.grid} onPress={() => runExport('share', true)} />
            <OptionRow icon="image-outline" title="Save artwork" hint="Without the grid, to your photo library" tint={colors.grid} onPress={() => runExport('save', true)} />
          </>
        )}
        {art && Platform.OS === 'web' && <OptionRow icon="image-outline" title="Download artwork" hint="Without the grid" tint={colors.grid} onPress={() => runExport('save', true)} />}
        {/* Without a grid, the artwork alone is all there is to export. */}
        {art && grid.hidden ? null : Platform.OS === 'web' ? (
          <OptionRow icon="download-outline" title="Download image" hint="Saves a JPEG to your downloads" tint={colors.grid} onPress={() => runExport('save')} />
        ) : (
          <>
            <OptionRow icon="download-outline" title={art ? 'Save with grid' : 'Save to Photos'} hint="Keeps a copy in your photo library" tint={colors.grid} onPress={() => runExport('save')} />
            <OptionRow icon="share-outline" title={art ? 'Share with grid' : 'Share'} hint="Send it, print it or open it in another app" tint={colors.grid} onPress={() => runExport('share')} />
          </>
        )}
      </Sheet>

      {cropping === 'drawing' && drawing && drawingImage && (
        <CropView
          key={drawing.uri}
          image={drawingImage}
          width={drawing.width}
          height={drawing.height}
          title="Crop to your drawing"
          tint={colors.grid}
          shapes={[{ key: 'photo', label: 'Reference', ratio: Math.min(W, H) / Math.max(W, H) }]}
          onCancel={() => setCropping(null)}
          onDone={cropDrawing}
        />
      )}

      {cropping === 'photo' && image && (
        <CropView
          key={project.image.uri}
          skippable={justPicked}
          image={image}
          width={W}
          height={H}
          title="Crop photo"
          tint={colors.grid}
          shapes={[paperShape]}
          onCancel={() => setCropping(null)}
          onDone={applyCrop}
        />
      )}

      <SourceSheet
        visible={sheet === 'replace'}
        onClose={() => setSheet(null)}
        onPick={pickReplacement}
        title="Replace photo"
        description="Grid settings stay as they are. Focus progress starts over."
        tint={colors.grid}
      />

      <SourceSheet
        visible={sheet === 'drawing'}
        onClose={() => setSheet(null)}
        onPick={pickDrawing}
        title="Replace drawing photo"
        description="Photograph your drawing straight on, in even light."
        tint={colors.grid}
      />
    </>
  );
}
