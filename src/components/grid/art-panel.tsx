import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Chips } from '@/components/ui/chips';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Slider } from '@/components/ui/slider';
import { Swatches } from '@/components/ui/swatches';
import { ToggleRow } from '@/components/ui/toggle';
import { fonts, makeStyles, radius, space, useColors } from '@/constants/theme';
import { popColors } from '@/lib/art-effects';
import { cleanLetters } from '@/lib/letter-art';
import { defaultArt, type ArtSettings, type LetterLook } from '@/store/projects';

const inks = ['#111111', '#1F3A93', '#B3261E', '#1B6B3A', '#6A3FB5', '#8A4B12'];

type Props = {
  art: ArtSettings;
  /** Space between rings on the artist's paper, ready to read. */
  ringSpace: string;
  /** How many cubes the whole picture takes. */
  cubeCount: number;
  onChange: (patch: Partial<ArtSettings>) => void;
};

const looks: { value: LetterLook; label: string }[] = [
  { value: 'color', label: 'Photo colours on black' },
  { value: 'white', label: 'White on black' },
  { value: 'ink', label: 'Ink on white' },
  { value: 'colorOnWhite', label: 'Photo colours on white' },
  { value: 'code', label: 'Computer code' },
];

/** Settings of the art style a drawing was started with. */
export function ArtPanel({ art, ringSpace, cubeCount, onChange }: Props) {
  return (
    <>
      {art.style === 'circle' && <CircleControls art={art} ringSpace={ringSpace} onChange={onChange} />}
      {art.style === 'letter' && <LetterControls art={art} onChange={onChange} />}
      {art.style === 'pop' && <PopControls art={art} onChange={onChange} />}
      {art.style === 'pixel' && <PixelControls art={art} onChange={onChange} />}
      {art.style === 'cube' && <CubeControls art={art} cubeCount={cubeCount} onChange={onChange} />}
      {art.style === 'dot' && <DotControls art={art} onChange={onChange} />}
      {art.style === 'wave' && <WaveControls art={art} onChange={onChange} />}
      {art.style !== 'pop' && art.style !== 'cube' && art.style !== 'pixel' && (art.style !== 'letter' || art.look === 'ink') && (
        <Section title="Ink colour">
          <Swatches options={inks} value={art.ink} onChange={(ink) => onChange({ ink })} />
        </Section>
      )}
    </>
  );
}

type ControlProps = Pick<Props, 'art' | 'onChange'>;

const percent = (v: number) => `${Math.round(v * 100)}%`;

function PopControls({ art, onChange }: ControlProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <>
      <Section title="Colours">
        <View style={styles.palettes}>
          {popColors.map((set, index) => (
            <PressableScale
              key={set.join()}
              haptic
              accessibilityRole="radio"
              accessibilityState={{ selected: art.palette === index }}
              accessibilityLabel={`Colour set ${index + 1}`}
              onPress={() => onChange({ palette: index })}
              style={[styles.palette, art.palette === index && { borderColor: colors.text }]}>
              {set.map((color) => (
                <View key={color} style={[styles.paletteColor, { backgroundColor: color }]} />
              ))}
            </PressableScale>
          ))}
        </View>
      </Section>
      <Section title="Shapes" hint="Outline the shapes first, then fill each with its flat colour, lightest first.">
        <Slider label="Simplify" value={art.smooth} min={1} max={10} step={0.5} defaultValue={defaultArt.smooth} tint={colors.grid} onChange={(smooth) => onChange({ smooth })} />
      </Section>
    </>
  );
}

function PixelControls({ art, onChange }: ControlProps) {
  const tint = useColors().grid;
  return (
    <Section title="Pixels" hint={`Every grid square holds ${art.pixels} × ${art.pixels}, in ${art.colors} colours or fewer. Colour them in, or use it as a pattern for beads or cross-stitch.`}>
      <Segmented
        options={[
          { value: 'squares', label: 'Squares' },
          { value: 'beads', label: 'Beads' },
        ]}
        value={art.beads ? 'beads' : 'squares'}
        onChange={(value) => onChange({ beads: value === 'beads' })}
      />
      <Slider label="Pixels per square" value={art.pixels} min={2} max={16} step={1} defaultValue={defaultArt.pixels} tint={tint} onChange={(pixels) => onChange({ pixels })} />
      <Slider label="Colours" value={art.colors} min={3} max={32} step={1} defaultValue={defaultArt.colors} tint={tint} onChange={(colors) => onChange({ colors })} />
    </Section>
  );
}

function CubeControls({ art, cubeCount, onChange }: ControlProps & Pick<Props, 'cubeCount'>) {
  const tint = useColors().grid;
  return (
    <Section
      title="Cubes"
      hint={`The whole picture is ${cubeCount.toLocaleString()} cubes. Every grid square holds ${art.cubes} × ${art.cubes}. Colour in the stickers, or build it with real cubes.`}>
      <Slider label="Cubes per square" value={art.cubes} min={1} max={5} step={1} defaultValue={defaultArt.cubes} tint={tint} onChange={(cubes) => onChange({ cubes })} />
    </Section>
  );
}

function DotControls({ art, onChange }: ControlProps) {
  const tint = useColors().grid;
  return (
    <Section title="Dots" hint={`Every grid square holds ${art.dots} × ${art.dots} dots. Only their size changes: big where the picture is dark, small where it is light.`}>
      <Slider label="Dots per square" value={art.dots} min={4} max={16} step={1} defaultValue={defaultArt.dots} tint={tint} onChange={(dots) => onChange({ dots })} />
      <Slider label="Dot size" value={art.weight} min={0.5} max={1} step={0.01} defaultValue={defaultArt.weight} tint={tint} format={percent} onChange={(weight) => onChange({ weight })} />
    </Section>
  );
}

function WaveControls({ art, onChange }: ControlProps) {
  const tint = useColors().grid;
  return (
    <Section title="Waves" hint="Draw the thin wavy lines first, then thicken them where the picture is dark.">
      <Slider label="Lines" value={art.lines} min={20} max={120} step={1} defaultValue={defaultArt.lines} tint={tint} onChange={(lines) => onChange({ lines })} />
      <Slider label="Wave height" value={art.wave} min={0} max={1} step={0.01} defaultValue={defaultArt.wave} tint={tint} format={percent} onChange={(wave) => onChange({ wave })} />
      <Slider label="Line thickness" value={art.weight} min={0.4} max={1} step={0.01} defaultValue={defaultArt.weight} tint={tint} format={percent} onChange={(weight) => onChange({ weight })} />
    </Section>
  );
}

function CircleControls({ art, ringSpace, onChange }: Pick<Props, 'art' | 'ringSpace' | 'onChange'>) {
  const tint = useColors().grid;
  return (
    <Section
      title="Circles"
      hint={`On your paper, ${art.spiral ? 'each turn is' : 'rings are'} ${ringSpace} apart. Draw ${art.spiral ? 'the spiral' : 'them'} lightly first, then thicken the line where the picture is dark.`}>
      <Segmented
        options={[
          { value: 'rings', label: 'Rings' },
          { value: 'spiral', label: 'One spiral' },
        ]}
        value={art.spiral ? 'spiral' : 'rings'}
        onChange={(value) => onChange({ spiral: value === 'spiral' })}
      />
      <Slider label={art.spiral ? 'Turns' : 'Rings'} value={art.turns} min={12} max={90} step={1} defaultValue={defaultArt.turns} tint={tint} onChange={(turns) => onChange({ turns })} />
      <Slider
        label="Line thickness"
        value={art.weight}
        min={0.4}
        max={1}
        step={0.01}
        defaultValue={defaultArt.weight}
        tint={tint}
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(weight) => onChange({ weight })}
      />
      <ToggleRow label="Round picture" hint="Turn off to fill the whole page" value={art.round} tint={tint} onChange={(round) => onChange({ round })} />
    </Section>
  );
}

function LetterControls({ art, onChange }: Pick<Props, 'art' | 'onChange'>) {
  const colors = useColors();
  const styles = useStyles();
  // Kept apart from the saved letters, so the field can be emptied while typing without blanking the picture.
  const [text, setText] = useState(art.text);
  return (
    <>
      {art.look !== 'code' && (
        <Section title="Your words" hint="One letter, a name or a short message, repeated over the picture. English letters and numbers.">
          <TextInput
            accessibilityLabel="Letter, name or message"
            value={text}
            onChangeText={(input) => {
              const next = cleanLetters(input);
              setText(next);
              if (next.trim()) onChange({ text: next });
            }}
            onBlur={() => setText(art.text.trim())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={40}
            returnKeyType="done"
            placeholder="LOVE"
            placeholderTextColor={colors.textFaint}
            selectionColor={colors.accent}
            style={styles.input}
          />
        </Section>
      )}
      <Section title="Look">
        <Chips options={looks} value={art.look} onChange={(look) => onChange({ look })} tint={colors.grid} />
      </Section>
      <Section
        title="Detail"
        hint={
          art.look === 'code'
            ? `Every grid square holds ${art.perSquare} lines of signs, from . for dark to @ for bright.`
            : `Every grid square holds ${art.perSquare} lines of text. Write the letters bolder where they are bold here, and lighter where they are faint.`
        }>
        <Slider label="Lines per square" value={art.perSquare} min={4} max={20} step={1} defaultValue={defaultArt.perSquare} tint={colors.grid} onChange={(perSquare) => onChange({ perSquare })} />
      </Section>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  palettes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  palette: { flexDirection: 'row', width: 92, height: 44, padding: 3, borderRadius: radius.md, borderWidth: 2, borderColor: colors.border, overflow: 'hidden' },
  paletteColor: { flex: 1 },
  input: {
    height: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 18,
    letterSpacing: 2,
  },
}));
