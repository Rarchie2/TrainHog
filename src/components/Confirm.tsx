import { useState } from 'react';
import { View } from 'react-native';
import type { IconName } from './Icon';
import { Body, Button, useUI } from './ui';

// A delete button that asks first, on the page itself (pop-up alerts don't
// work on the web version). `warning` says what will go.
export function ConfirmDelete({ title, warning, confirm, onConfirm, icon = 'x', small = true }: { title: string; warning: string; confirm: string; onConfirm: () => void; icon?: IconName; small?: boolean }) {
  const { c } = useUI();
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button small={small} variant="ghost" icon={icon} title={title} onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: 14, backgroundColor: c.badSoft, flexBasis: '100%' }}>
      <Body>{warning}</Body>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button
          small
          variant="danger"
          icon="x"
          title={confirm}
          onPress={() => {
            setAsking(false);
            onConfirm();
          }}
        />
        <Button small variant="ghost" title="Cancel" onPress={() => setAsking(false)} />
      </View>
    </View>
  );
}
