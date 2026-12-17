/** How the photo sits on the crop screen: a point of the photo is drawn at `offset + scale * (fit + point * k)`. */
export type CropView = { scale: number; x: number; y: number };
export type CropFit = { k: number; x: number; y: number; W: number; H: number; minSide: number };

const MAX_SCALE = 10;

/**
 * Zooms the photo to `wanted` while the crop frame stays where it is on the screen, so what changes is the part
 * of the photo inside it. The point of the photo that was under `from` ends up under `to`, unless that would
 * uncover part of the frame. Frames are left, top, right, bottom in the photo's pixels.
 */
export function zoomUnderFrame(frame: number[], view: CropView, fit: CropFit, wanted: number, from: { x: number; y: number }, to: { x: number; y: number }) {
  'worklet';
  const { k, W, H, minSide } = fit;
  // The frame on the screen, which does not change.
  const left = view.x + view.scale * (fit.x + frame[0] * k);
  const top = view.y + view.scale * (fit.y + frame[1] * k);
  const width = (frame[2] - frame[0]) * k * view.scale;
  const height = (frame[3] - frame[1]) * k * view.scale;

  const smallest = Math.max(1, width / (W * k), height / (H * k));
  const largest = Math.max(smallest, Math.min(MAX_SCALE, width / (minSide * k), height / (minSide * k)));
  const scale = Math.min(largest, Math.max(smallest, wanted));
  const x = to.x - (from.x - view.x) * (scale / view.scale);
  const y = to.y - (from.y - view.y) * (scale / view.scale);

  const w = Math.min(W, width / (k * scale));
  const h = Math.min(H, height / (k * scale));
  const l = Math.min(W - w, Math.max(0, ((left - x) / scale - fit.x) / k));
  const t = Math.min(H - h, Math.max(0, ((top - y) / scale - fit.y) / k));
  return {
    frame: [l, t, l + w, t + h],
    view: { scale, x: left - scale * (fit.x + l * k), y: top - scale * (fit.y + t * k) },
  };
}
