import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { currencyDecimals, parseAmount } from '@/domain/money';
import { CURRENCIES, type Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { restoreBackup, type Backup } from '@/services/backup';
import { completeOnboarding, skipOnboarding } from '@/services/onboarding';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Logo } from '@/ui/components/Logo';
import { Screen } from '@/ui/components/Screen';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { TextField } from '@/ui/components/TextField';
import { pickBackup } from '@/ui/data/pickBackup';
import { spacing } from '@/ui/theme';

const currencyOptions = CURRENCIES.map((value) => ({
  value,
  label: fr.welcome.currencies[value],
}));

const startingTypes = ['cash', 'bank', 'mobile_money'] as const;

export function Welcome() {
  const [currency, setCurrency] = useState<Currency>('MGA');
  const [balances, setBalances] = useState({ cash: '', bank: '', mobile_money: '' });
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    const accounts = startingTypes.map((type) => ({
      type,
      name: fr.account.types[type],
      // An unreadable amount is refused by the service.
      initialBalance:
        balances[type].trim() === '' ? 0 : (parseAmount(balances[type], currency) ?? -1),
    }));
    const outcome = attempt(() => completeOnboarding(appContext, { currency, accounts }));
    if (!outcome.ok) setError(errorMessage(outcome.violation));
  };

  const restore = (backup: Backup | null) => {
    if (!backup) return;
    const outcome = attempt(() => {
      restoreBackup(appContext, backup, 'replace');
      skipOnboarding(appContext);
    });
    if (!outcome.ok) setError(errorMessage(outcome.violation));
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Logo size={96} />
        <AppText variant="headline" accessibilityRole="header" style={styles.centered}>
          {fr.welcome.title}
        </AppText>
        <AppText color="textMuted" style={styles.centered}>
          {fr.welcome.subtitle}
        </AppText>
      </View>

      <AppText variant="subtitle">{fr.welcome.currency}</AppText>
      <SegmentedControl options={currencyOptions} value={currency} onChange={setCurrency} />

      <AppText variant="subtitle">{fr.welcome.balances}</AppText>
      <AppText variant="caption" color="textMuted">
        {fr.welcome.balancesHint}
      </AppText>
      {startingTypes.map((type) => (
        <TextField
          key={type}
          label={fr.account.types[type]}
          value={balances[type]}
          onChangeText={(value) => {
            setError(null);
            setBalances((current) => ({ ...current, [type]: value }));
          }}
          keyboardType={currencyDecimals(currency) > 0 ? 'decimal-pad' : 'number-pad'}
          placeholder="0"
        />
      ))}

      {error && (
        <AppText color="expense" accessibilityLiveRegion="assertive">
          {error}
        </AppText>
      )}
      <Button label={fr.welcome.start} onPress={start} />
      <Button
        variant="ghost"
        label={fr.welcome.restore}
        onPress={() => void pickBackup().then(restore)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  centered: { textAlign: 'center' },
});
