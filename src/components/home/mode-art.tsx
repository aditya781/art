import { Canvas, Circle, Group, LinearGradient, Path, Rect, RoundedRect, Skia, vec } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Easing, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { makeStyles } from '@/constants/theme';

const BOX_W = 300;
const ART_HEIGHT = 132;

const draw = { duration: 1100, easing: Easing.out(Easing.cubic) };

/** Canvas that scales a 300×132 drawing down to fit narrow cards and centres it. */
function ArtCanvas({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const scale = Math.min(1, width / BOX_W);
  return (
    <View style={styles.art} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Canvas style={StyleSheet.absoluteFill}>
          <Group transform={[{ translateX: (width - BOX_W * scale) / 2 }, { scale }]}>{children}</Group>
        </Canvas>
      )}
    </View>
  );
}

function Picture({ from, to, opacity = 1 }: { from: string; to: string; opacity?: number | ReturnType<typeof useSharedValue<number>> }) {
  return (
    <Group opacity={opacity} clip={Skia.RRectXY(Skia.XYWHRect(60, 12, 180, 108), 10, 10)}>
      <RoundedRect x={60} y={12} width={180} height={108} r={10}>
        <LinearGradient start={vec(60, 12)} end={vec(240, 120)} colors={[from, to]} />
      </RoundedRect>
      <Circle cx={196} cy={46} r={17} color="rgba(255,255,255,0.85)" />
      <Path path="M60 120 L60 92 L104 58 L140 90 L164 72 L240 120 Z" color="rgba(20,16,30,0.55)" />
      <Path path="M60 120 L60 106 L96 84 L150 120 Z" color="rgba(20,16,30,0.45)" />
    </Group>
  );
}

const gridLines = (() => {
  let d = '';
  for (let x = 90; x < 240; x += 30) d += `M${x} 12 L${x} 120 `;
  for (let y = 39; y < 120; y += 27) d += `M60 ${y} L240 ${y} `;
  return d;
})();

export function GridArt() {
  const end = useSharedValue(0);
  useEffect(() => {
    end.set(withDelay(350, withTiming(1, draw)));
  }, [end]);

  return (
    <ArtCanvas>
      <Picture from="#FFC24A" to="#FF6B4A" />
      <Path path={gridLines} style="stroke" strokeWidth={1.5} color="rgba(255,255,255,0.92)" end={end} />
    </ArtCanvas>
  );
}

/** Rings that swell on one side, like a ball in the light. */
const rings = Array.from({ length: 9 }, (_, i) => {
  const r = 6 + i * 6.4;
  const parts = Array.from({ length: 36 }, (_, j) => {
    const a = (j / 36) * Math.PI * 2;
    const b = ((j + 1.15) / 36) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    // Distance from the bright spot at the upper left.
    const dark = Math.min(1, Math.hypot(x + 22, y + 24) / 82);
    return { d: `M${150 + x} ${66 + y} L${150 + Math.cos(b) * r} ${66 + Math.sin(b) * r}`, dark };
  });
  return parts;
}).flat();
const ringSteps = [1, 2, 3, 4, 5].map((step) => ({
  width: 0.5 + step * 0.95,
  d: rings
    .filter((part) => Math.max(1, Math.ceil(part.dark * 5)) === step)
    .map((part) => part.d)
    .join(' '),
}));

/** Rows of the letter A in three strengths, which together make a heart. */
const letterSteps = (() => {
  const steps = ['', '', ''];
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 11; col++) {
      const x = 90 + col * 11.2;
      const y = 6 + row * 11.2;
      const hx = (col - 5) / 3.7;
      const hy = (4.4 - row) / 3.7;
      const heart = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3;
      steps[heart < -0.12 ? 2 : heart < 0.35 ? 1 : 0] += `M${x} ${y + 8} L${x + 3.6} ${y} L${x + 7.2} ${y + 8} M${x + 1.5} ${y + 5.2} L${x + 5.7} ${y + 5.2} `;
    }
  }
  return steps;
})();

/** One small framed picture of the art styles banner, 60 wide, with its middle at (x, y). */
function Tile({ x, y, turn, children }: { x: number; y: number; turn: number; children: React.ReactNode }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { rotate: turn }, { translateX: -33 }, { translateY: -33 }]}>
      <RoundedRect x={1} y={4} width={66} height={66} r={12} color="rgba(20,12,70,0.28)" />
      <RoundedRect x={0} y={0} width={66} height={66} r={12} color="#FFFFFF" />
      <Group clip={Skia.RRectXY(Skia.XYWHRect(3, 3, 60, 60), 9, 9)}>{children}</Group>
    </Group>
  );
}

/** Three art styles as a fan of small pictures. Still, since it sits next to things that should get the attention first. */
export function StylesArt({ size = 1 }: { size?: number }) {
  const scale = 60 / 132;
  return (
    <Canvas style={{ width: 150 * size, height: 104 * size }}>
      <Group transform={[{ scale: size }]}>
        <Tile x={38} y={56} turn={-0.2}>
          {/* A square of the picture, its right half still a negative. */}
          <Group transform={[{ translateX: 3 - 92 * 0.56 }, { translateY: 3 - 12 * 0.56 }, { scale: 0.56 }]}>
            <Picture from="#FFC24A" to="#FF6B4A" />
            <Rect x={146} y={12} width={94} height={108} color="#FFFFFF" blendMode="difference" />
          </Group>
        </Tile>
        <Tile x={112} y={56} turn={0.2}>
          <Group transform={[{ translateX: 3 - 84 * scale }, { translateY: 3 }, { scale }]}>
            <Path path={letterSteps[0]} style="stroke" strokeWidth={0.9} color="rgba(23,24,28,0.3)" />
            <Path path={letterSteps[1]} style="stroke" strokeWidth={1.4} color="rgba(23,24,28,0.7)" />
            <Path path={letterSteps[2]} style="stroke" strokeWidth={2.8} color="#EE5230" />
          </Group>
        </Tile>
        <Tile x={75} y={46} turn={0}>
          <Group transform={[{ translateX: 3 - 84 * scale }, { translateY: 3 }, { scale }]}>
            {ringSteps.map(({ width, d }) => (
              <Path key={width} path={d} style="stroke" strokeWidth={width} color="#3B2BC4" />
            ))}
          </Group>
        </Tile>
      </Group>
    </Canvas>
  );
}

const doodles =
  'M22 44 C40 12 58 76 78 42 S116 12 134 44 ' +
  'M168 26 L182 52 L196 26 L210 52 L224 26 L238 52 L252 26 L266 52 ' +
  'M42 98 a18 18 0 1 0 36 0 a12 12 0 1 0 -24 0 a6 6 0 1 0 12 0 ' +
  'M150 70 L156 88 L175 88 L160 99 L166 117 L150 106 L134 117 L140 99 L125 88 L144 88 Z ' +
  'M196 84 q10 -14 20 0 t20 0 t20 0 t20 0 ' +
  'M200 108 q10 -14 20 0 t20 0 t20 0 ' +
  'M96 78 l16 16 m0 -16 l-16 16 ' +
  'M20 70 l14 0 M27 63 l0 14';

export function DoodleArt() {
  const end = useSharedValue(0);
  const overlay = useSharedValue(0.15);
  useEffect(() => {
    end.set(withDelay(350, withTiming(1, { ...draw, duration: 1500 })));
    overlay.set(withDelay(1200, withRepeat(withTiming(0.8, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [end, overlay]);

  return (
    <ArtCanvas>
      <RoundedRect x={8} y={6} width={284} height={120} r={12} color="#26252E" />
      <Picture from="#8C7BFF" to="#FF6BB5" opacity={overlay} />
      <Path path={doodles} style="stroke" strokeWidth={2} strokeCap="round" strokeJoin="round" color="rgba(255,255,255,0.9)" end={end} />
    </ArtCanvas>
  );
}

const useStyles = makeStyles((colors) => ({
  // Sized by ratio so the height is right on the first layout pass and never changes after the card is on screen.
  art: { overflow: 'hidden', width: '100%', aspectRatio: BOX_W / ART_HEIGHT, maxHeight: ART_HEIGHT },
}));
