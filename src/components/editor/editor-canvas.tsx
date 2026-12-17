import { Canvas } from '@shopify/react-native-skia';
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, type ComposedGesture, type GestureType } from 'react-native-gesture-handler';

type Props = {
  gesture: GestureType | ComposedGesture;
  /** Web only: mouse wheel or trackpad scroll at a point in canvas coordinates. */
  onWheel: (x: number, y: number, deltaY: number) => void;
  onSize: (size: { width: number; height: number }) => void;
  children: ReactNode;
};

/** Full-size Skia canvas that reports its size and receives the editor's touch gestures. */
export function EditorCanvas({ gesture, onWheel, onSize, children }: Props) {
  const container = useRef<View>(null);
  // While the settings panel slides, the canvas changes size on every frame. Passing each of those
  // to the editor would re-render the whole scene 60 times a second, so only the size it settles at
  // is reported. The very first size goes through at once so the picture appears without delay.
  const reported = useRef(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const report = (size: { width: number; height: number }) => {
    if (pending.current) clearTimeout(pending.current);
    if (!reported.current) {
      reported.current = true;
      onSize(size);
      return;
    }
    pending.current = setTimeout(() => {
      pending.current = null;
      onSize(size);
    }, 90);
  };
  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    [],
  );
  const wheel = useRef(onWheel);
  useEffect(() => {
    wheel.current = onWheel;
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = container.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const listener = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      wheel.current(event.clientX - bounds.left, event.clientY - bounds.top, event.deltaY);
    };
    element.addEventListener('wheel', listener, { passive: false });
    return () => element.removeEventListener('wheel', listener);
  }, []);

  return (
    <View
      ref={container}
      style={StyleSheet.absoluteFill}
      onLayout={(e) => report({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <GestureDetector gesture={gesture}>
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Canvas style={StyleSheet.absoluteFill}>{children}</Canvas>
        </View>
      </GestureDetector>
    </View>
  );
}
