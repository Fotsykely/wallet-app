import { router } from 'expo-router';
import { useState } from 'react';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import type { AppDatabase } from '@/db/types';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getFilterChoices } from '@/services/history';
import { getSettings, setIncomeRules } from '@/services/settings';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { ModalScreen } from '@/ui/components/ModalScreen';
import { TextField } from '@/ui/components/TextField';
import { haptic } from '@/ui/haptics';
import { useAuthorization } from '@/ui/security/useAuthorization';

const readRules = (db: AppDatabase) => ({
  envelopes: getFilterChoices(db).envelopes.filter((envelope) => !envelope.isSystem),
  rules: getSettings(db).incomeRules,
});

/** R5: the share of every income sent straight to an envelope. */
export default function IncomeRulesScreen() {
  const { envelopes, rules } = useDatabaseValue(readRules);
  const [percents, setPercents] = useState<Record<string, string>>(() =>
    Object.fromEntries(rules.map((rule) => [rule.envelopeId, String(rule.percent)])),
  );
  const [error, setError] = useState<string | null>(null);
  const { ensureProtection, sheet } = useAuthorization();

  const entered = envelopes
    .map(({ id }) => ({ envelopeId: id, percent: Number(percents[id] || 0) }))
    .filter((rule) => rule.percent !== 0);
  const total = entered.reduce((sum, rule) => sum + (rule.percent || 0), 0);

  const save = async () => {
    const lockedIds = new Set(envelopes.filter((e) => e.isLocked).map((e) => e.id));
    if (entered.some((rule) => lockedIds.has(rule.envelopeId)) && !(await ensureProtection())) {
      return;
    }
    const outcome = attempt(() => setIncomeRules(appContext, entered));
    if (!outcome.ok) {
      haptic('reject');
      return setError(errorMessage(outcome.violation));
    }
    haptic('success');
    router.back();
  };

  return (
    <ModalScreen
      title={fr.incomeRules.title}
      onClose={() => router.back()}
      footer={
        <>
          {error && (
            <AppText color="expense" accessibilityLiveRegion="assertive">
              {error}
            </AppText>
          )}
          <AppText color={total > 100 ? 'expense' : 'textMuted'}>
            {fr.incomeRules.total(total)}
          </AppText>
          <Button label={fr.actions.save} onPress={() => void save()} />
        </>
      }
    >
      <AppText color="textMuted">{fr.incomeRules.description}</AppText>
      {envelopes.map((envelope) => (
        <TextField
          key={envelope.id}
          label={fr.incomeRules.percentOf(envelope.name)}
          value={percents[envelope.id] ?? ''}
          onChangeText={(value) => {
            setError(null);
            setPercents((current) => ({ ...current, [envelope.id]: value }));
          }}
          keyboardType="number-pad"
          maxLength={3}
          placeholder="0"
        />
      ))}
      {sheet}
    </ModalScreen>
  );
}
