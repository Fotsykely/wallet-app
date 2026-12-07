import { Inbox } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Money } from '@/ui/components/Money';
import { radius, sizes, spacing, useTheme } from '@/ui/theme';

type UnallocatedBannerProps = {
  unallocated: number;
  currency: Currency;
  onAllocate: () => void;
};

/** Money waiting for a purpose. Hidden when there is none. */
export function UnallocatedBanner({ unallocated, currency, onAllocate }: UnallocatedBannerProps) {
  const { colors } = useTheme();
  if (unallocated === 0) return null;

  return (
    <View style={[styles.banner, { backgroundColor: colors.primarySoft }]}>
      <Inbox size={sizes.iconLg} color={colors.primary} />
      <View style={styles.text}>
        <AppText variant="caption">{fr.home.unallocated}</AppText>
        <Money
          variant="title"
          amount={unallocated}
          currency={currency}
          color={unallocated < 0 ? 'expense' : 'text'}
        />
        {unallocated < 0 && (
          <AppText variant="caption" color="expense">
            {fr.home.overAllocated}
          </AppText>
        )}
      </View>
      {unallocated > 0 && <Button label={fr.home.allocate} onPress={onAllocate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  text: { flex: 1 },
});
