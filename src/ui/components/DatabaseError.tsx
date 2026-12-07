import { DatabaseZap } from 'lucide-react-native';
import { View } from 'react-native';

import { fr } from '@/i18n/fr';
import { useTheme } from '@/ui/theme';

import { EmptyState } from './EmptyState';

export function DatabaseError() {
  const { colors } = useTheme();

  return (
    <View accessibilityRole="alert" style={{ flex: 1, backgroundColor: colors.background }}>
      <EmptyState
        icon={DatabaseZap}
        title={fr.database.errorTitle}
        description={fr.database.errorDescription}
      />
    </View>
  );
}
