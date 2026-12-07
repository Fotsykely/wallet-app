import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { fr } from '@/i18n/fr';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type PeriodNavigatorProps = {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  isNextDisabled?: boolean;
};

export function PeriodNavigator({
  label,
  onPrevious,
  onNext,
  isNextDisabled,
}: PeriodNavigatorProps) {
  return (
    <View style={styles.row}>
      <IconButton icon={ChevronLeft} label={fr.actions.previous} onPress={onPrevious} />
      <AppText variant="subtitle" accessibilityLiveRegion="polite" style={styles.label}>
        {label}
      </AppText>
      <IconButton
        icon={ChevronRight}
        label={fr.actions.next}
        onPress={onNext}
        disabled={isNextDisabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1, textAlign: 'center' },
});
