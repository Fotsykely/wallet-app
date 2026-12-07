import { router } from 'expo-router';
import { ArrowRightLeft, Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import { formatMoney } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { getAccounts } from '@/services/accounts';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Money } from '@/ui/components/Money';
import { sizes, spacing } from '@/ui/theme';

/** F5: where the money really is. */
export function AccountsView() {
  const { currency, total, accounts } = useDatabaseValue(getAccounts);

  return (
    <>
      <View accessible style={styles.total}>
        <AppText color="textMuted">{fr.budget.totalBalance}</AppText>
        <Money
          variant="headline"
          amount={total}
          currency={currency}
          color={total < 0 ? 'expense' : 'text'}
        />
      </View>

      <Card>
        {accounts.map((account) => {
          const kind = account.archived
            ? `${fr.account.types[account.type]} · ${fr.budget.archived}`
            : fr.account.types[account.type];
          return (
            <Pressable
              key={account.id}
              onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${account.name}, ${formatMoney(account.balance, currency)}, ${kind}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <ItemIcon icon={account.icon} color={account.color} />
              <View style={styles.name}>
                <AppText numberOfLines={1}>{account.name}</AppText>
                <AppText variant="caption" color="textMuted">
                  {kind}
                </AppText>
              </View>
              <Money
                variant="subtitle"
                amount={account.balance}
                currency={currency}
                color={account.balance < 0 ? 'expense' : 'text'}
              />
            </Pressable>
          );
        })}
      </Card>

      <Button
        variant="secondary"
        icon={Plus}
        label={fr.budget.newAccount}
        onPress={() => router.push('/account/new')}
      />
      {accounts.filter((account) => !account.archived).length > 1 && (
        <Button
          variant="ghost"
          icon={ArrowRightLeft}
          label={fr.budget.transfer}
          onPress={() =>
            router.push({ pathname: '/transaction/new', params: { type: 'transfer' } })
          }
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  total: { alignItems: 'center', gap: spacing.xs },
  row: {
    minHeight: sizes.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  name: { flex: 1 },
  pressed: { opacity: 0.6 },
});
