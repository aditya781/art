import { Sheet } from '@/components/ui/sheet';

import { StartOptions, type StartProps } from './start-options';

type Props = StartProps & { visible: boolean; onClose: () => void };

export function NewDrawingSheet({ visible, onClose, ...start }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="New drawing">
      <StartOptions {...start} />
    </Sheet>
  );
}
