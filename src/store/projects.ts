import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { PaperId, Unit } from '@/lib/paper';

export type ImageAsset = { uri: string; width: number; height: number };

export type Adjust = {
  /** -1..1 */
  brightness: number;
  /** -1..1 */
  contrast: number;
  /** -1..1, -1 is black & white */
  saturation: number;
  /** Number of tonal steps for a value study; 0 turns it off. */
  tones: number;
};

export type GridSettings = {
  cols: number;
  rows: number;
  square: boolean;
  lineWidth: number;
  color: string;
  opacity: number;
  diagonals: boolean;
  labels: boolean;
  /** No grid at all, for a picture to look at or trace. Missing on drawings saved before this existed. */
  hidden?: boolean;
  paper: PaperId;
  unit: Unit;
  customW: number;
  customH: number;
};

/** Corner points of the reference image on the doodle photo: TL, TR, BR, BL as x,y pairs. */
export type Quad = number[];

export type BlendId = 'srcOver' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten' | 'difference';

/** Shows only the doodle marks, with the wall or paper behind them removed. */
export type LineSettings = {
  on: boolean;
  /** 0..1, how faint a mark may be and still count as a line. */
  sensitivity: number;
  /** Each mark keeps its own colour; otherwise every mark is drawn in `color`. */
  original: boolean;
  color: string;
  /** A line picked from the photo, with the surface right under it; only marks like it are kept. */
  ink: { line: string; surface: string } | null;
  /** Drops dots of grain, texture or dust that are too small to be part of a line. */
  specks: boolean;
};

export type LetterLook = 'color' | 'white' | 'ink' | 'colorOnWhite' | 'code';

/** The photo redrawn in a style that can be copied by hand. Each style uses only its own settings. */
export type ArtSettings = {
  style: 'pop' | 'pixel' | 'cube' | 'dot' | 'circle' | 'letter' | 'wave';
  ink: string;
  /** Circle: one continuous spiral instead of separate rings. */
  spiral: boolean;
  /** Circle: rings, or turns of the spiral, from the middle to the nearest edge. */
  turns: number;
  /** Circle, wave and dot: 0..1, how much of the space the darkest parts fill. */
  weight: number;
  /** Circle: a round picture instead of a full page. */
  round: boolean;
  /** Letter: what is written, repeated over the page. */
  text: string;
  /** Letter: lines of text in each grid square. */
  perSquare: number;
  /** Letter: the paper, and whether the letters are in one ink or in the colours of the photo. */
  look: LetterLook;
  /** Dot: dots along each side of a grid square. */
  dots: number;
  /** Pixel: pixels along each side of a grid square. */
  pixels: number;
  /** Pixel: how many colours are used. */
  colors: number;
  /** Pixel: round beads instead of squares. */
  beads: boolean;
  /** Cube: cubes along each side of a grid square, each three stickers wide. */
  cubes: number;
  /** Pop: which set of four colours. */
  palette: number;
  /** Pop: how much small shapes melt together. */
  smooth: number;
  /** Wave: lines from top to bottom. */
  lines: number;
  /** Wave: 0..1, from straight lines to high waves. */
  wave: number;
};

type Base = { id: string; name: string; createdAt: number; updatedAt: number };

export type GridProject = Base & {
  kind: 'grid';
  image: ImageAsset;
  adjust: Adjust;
  grid: GridSettings;
  /** Finished cells in focus mode, stored as "col-row". */
  done: string[];
  /** Reverse art: the photo is shown as a negative to copy. Missing on drawings saved before this existed. */
  negative?: boolean;
  /** Reverse art: a photo of the finished negative drawing, which is turned back into the real picture. */
  drawing?: ImageAsset | null;
  /** How the picture revealed from `drawing` is adjusted. */
  drawingAdjust?: Adjust;
  /** Circle and letter art: how the photo is redrawn. Missing on every other drawing. */
  art?: ArtSettings;
};

export type DoodleProject = Base & {
  kind: 'doodle';
  doodle: ImageAsset;
  reference: ImageAsset | null;
  quad: Quad | null;
  opacity: number;
  blend: BlendId;
  doodleAdjust: Adjust;
  refAdjust: Adjust;
  /** Missing on drawings saved before this setting existed, and partial on ones saved before some of its options. */
  lines?: Partial<LineSettings>;
};

export type Project = GridProject | DoodleProject;

/** Art styles are grid drawings whose photo is shown in another form. */
export type ArtStyle = 'reverse' | ArtSettings['style'];

/** The ways to start a drawing. */
export type Method = Project['kind'] | ArtStyle;

/** The ways that are a grid over a photo, which can be switched between at any time. */
export type GridMethod = Exclude<Method, 'doodle'>;

export function methodOf(project: Project): Method {
  if (project.kind === 'doodle') return 'doodle';
  return project.art?.style ?? (project.negative ? 'reverse' : 'grid');
}

export const defaultAdjust: Adjust = { brightness: 0, contrast: 0, saturation: 0, tones: 0 };

/** A little extra contrast, since pencil on paper is never fully black, and no colour cast from the light in the room. */
export const defaultDrawingAdjust: Adjust = { brightness: 0, contrast: 0.2, saturation: -1, tones: 0 };

export const defaultArt: Omit<ArtSettings, 'style'> = { ink: '#111111', spiral: false, turns: 50, weight: 0.9, round: true, text: 'LOVE', perSquare: 8, look: 'ink', dots: 10, pixels: 8, colors: 12, beads: false, cubes: 3, palette: 0, smooth: 3, lines: 60, wave: 0.35 };

export const defaultLines: LineSettings = { on: false, sensitivity: 0.6, original: true, color: '#111111', ink: null, specks: true };

export const defaultGrid: GridSettings = {
  cols: 6,
  rows: 8,
  square: true,
  lineWidth: 1.5,
  color: '#FFFFFF',
  opacity: 0.9,
  diagonals: false,
  labels: true,
  paper: 'a4',
  unit: 'cm',
  customW: 30,
  customH: 40,
};

type State = {
  projects: Project[];
  createGrid: (image: ImageAsset, method?: GridMethod) => string;
  createDoodle: (doodle: ImageAsset) => string;
  update: (id: string, patch: Partial<GridProject> | Partial<DoodleProject>) => void;
  remove: (ids: string[]) => void;
};

const methodNames: Record<GridMethod, string> = { grid: 'Grid', reverse: 'Reverse', pop: 'Pop art', pixel: 'Pixels', cube: 'Cubes', dot: 'Dots', circle: 'Circles', letter: 'Letters', wave: 'Waves' };

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const dateLabel = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Sliders update the store every frame, so writes to disk are batched. */
function debounced(storage: StateStorage, delay = 400): StateStorage {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    getItem: (name) => storage.getItem(name),
    removeItem: (name) => storage.removeItem(name),
    setItem: (name, value) => {
      clearTimeout(timer);
      timer = setTimeout(() => storage.setItem(name, value), delay);
    },
  };
}

// Web keeps picked images as in-memory URLs that do not survive a reload, so projects stay in memory there.
const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => void memory.set(name, value),
  removeItem: (name) => void memory.delete(name),
};

/** A negative is easiest to copy with one pencil, and the art styles need clear lights and darks. */
export function adjustFor(method: GridMethod): Adjust {
  if (method === 'grid') return defaultAdjust;
  return method === 'reverse' ? { ...defaultAdjust, saturation: -1 } : { ...defaultAdjust, contrast: 0.2 };
}

/** Red lines show on black and on white, which every art style is full of. */
const lineColorFor = (method: GridMethod) => (method === 'grid' ? defaultGrid.color : '#FF3B30');

/**
 * What changes when a grid drawing gets another filter. The photo, the grid and the finished squares stay. The
 * adjustments, the line colour and the name follow the filter, unless the artist has changed them. `lastArt` brings back
 * the settings of a style used before.
 */
export function withFilter(project: GridProject, method: GridMethod, lastArt?: ArtSettings): Partial<GridProject> {
  const old = methodOf(project) as GridMethod;
  const usual = adjustFor(old);
  const untouched = (Object.keys(usual) as (keyof Adjust)[]).every((key) => project.adjust[key] === usual[key]);
  const named = `${methodNames[old]} · `;
  return {
    negative: method === 'reverse',
    art: method === 'grid' || method === 'reverse' ? undefined : { ...defaultArt, ...lastArt, ...project.art, style: method },
    adjust: untouched ? adjustFor(method) : project.adjust,
    grid: project.grid.color === lineColorFor(old) ? { ...project.grid, color: lineColorFor(method) } : project.grid,
    name: project.name.startsWith(named) ? `${methodNames[method]} · ${project.name.slice(named.length)}` : project.name,
  };
}

/** One line art was tried and taken out again; drawings made with it go on as classic grids. */
function withoutOneLine(saved: Pick<State, 'projects'>): Pick<State, 'projects'> {
  return {
    projects: saved.projects.map((p) => (p.kind === 'grid' && (p.art?.style as string | undefined) === 'line' ? { ...p, art: undefined } : p)),
  };
}

export const useProjects = create<State>()(
  persist(
    (set) => ({
      projects: [],
      createGrid: (image, method = 'grid') => {
        const id = newId();
        const now = Date.now();
        const plain: GridProject = {
          id,
          kind: 'grid',
          name: `${methodNames.grid} · ${dateLabel()}`,
          createdAt: now,
          updatedAt: now,
          image,
          adjust: defaultAdjust,
          grid: { ...defaultGrid, cols: image.width > image.height ? 8 : 6 },
          done: [],
        };
        const project: GridProject = { ...plain, ...withFilter(plain, method) };
        set((s) => ({ projects: [project, ...s.projects] }));
        return id;
      },
      createDoodle: (doodle) => {
        const id = newId();
        const now = Date.now();
        const project: DoodleProject = {
          id,
          kind: 'doodle',
          name: `Doodle · ${dateLabel()}`,
          createdAt: now,
          updatedAt: now,
          doodle,
          reference: null,
          quad: null,
          opacity: 0.55,
          blend: 'srcOver',
          doodleAdjust: defaultAdjust,
          refAdjust: defaultAdjust,
        };
        set((s) => ({ projects: [project, ...s.projects] }));
        return id;
      },
      update: (id, patch) =>
        set((s) => ({
          projects: s.projects.map((p) => (p.id === id ? ({ ...p, ...patch, updatedAt: Date.now() } as Project) : p)),
        })),
      remove: (ids) => set((s) => ({ projects: s.projects.filter((p) => !ids.includes(p.id)) })),
    }),
    {
      name: 'gridsketch-projects',
      version: 2,
      migrate: (saved) => withoutOneLine(saved as Pick<State, 'projects'>),
      storage: createJSONStorage(() => (Platform.OS === 'web' ? memoryStorage : debounced(AsyncStorage))),
      partialize: (s) => ({ projects: s.projects }),
    },
  ),
);

export function projectImages(project: Project): ImageAsset[] {
  if (project.kind === 'grid') return project.drawing ? [project.image, project.drawing] : [project.image];
  return project.reference ? [project.doodle, project.reference] : [project.doodle];
}
