import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/buttons';
import { Section } from '@/components/ui/section';
import { Slider } from '@/components/ui/slider';
import { ToggleRow } from '@/components/ui/toggle';
import { space, useColors } from '@/constants/theme';
import type { ImageSource } from '@/lib/images';
import { defaultDrawingAdjust, type Adjust } from '@/store/projects';

type Props = {
  hasDrawing: boolean;
  revealed: boolean;
  adjust: Adjust;
  onPick: (source: ImageSource) => void;
  onReveal: (revealed: boolean) => void;
  onAdjust: (patch: Partial<Adjust>) => void;
  onCrop: () => void;
  onReplace: () => void;
};

const percent = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`;

/** The last step of reverse art: photograph the negative drawing and turn it back into the real picture. */
export function RevealPanel({ hasDrawing, revealed, adjust, onPick, onReveal, onAdjust, onCrop, onReplace }: Props) {
  const colors = useColors();
  const tint = colors.grid;

  if (!hasDrawing) {
    return (
      <Section>
        <AppText dim>Finished drawing the negative? Photograph your drawing straight on, in even light, and watch the real picture appear.</AppText>
        <Button variant="primary" tint={tint} icon="camera-outline" label="Photograph your drawing" onPress={() => onPick('camera')} />
        <Button icon="images-outline" label="Choose from library" onPress={() => onPick('library')} />
      </Section>
    );
  }

  const bipolar = { min: -1, max: 1, step: 0.01, bipolar: true, format: percent, tint };
  return (
    <>
      <Section>
        <Button
          variant="primary"
          tint={tint}
          icon={revealed ? 'pencil-outline' : 'sparkles-outline'}
          label={revealed ? 'Show my drawing' : 'Reveal the picture'}
          onPress={() => onReveal(!revealed)}
        />
      </Section>
      <Section title="Revealed picture" hint="Raise the contrast if your pencil marks are light.">
        <Slider label="Brightness" value={adjust.brightness} defaultValue={0} onChange={(brightness) => onAdjust({ brightness })} {...bipolar} />
        <Slider label="Contrast" value={adjust.contrast} defaultValue={defaultDrawingAdjust.contrast} onChange={(contrast) => onAdjust({ contrast })} {...bipolar} />
        <ToggleRow
          label="Black & white"
          hint="Best for pencil and pen. Turn off for a drawing in colour."
          value={adjust.saturation === -1}
          tint={tint}
          onChange={(on) => onAdjust({ saturation: on ? -1 : 0 })}
        />
      </Section>
      <Section title="Photo of your drawing">
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button compact icon="crop-outline" label="Crop" onPress={onCrop} style={{ flex: 1 }} />
          <Button compact icon="camera-outline" label="Replace" onPress={onReplace} style={{ flex: 1 }} />
        </View>
      </Section>
    </>
  );
}
