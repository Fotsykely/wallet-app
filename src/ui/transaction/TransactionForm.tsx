import { ChevronDown, ChevronUp, Trash2, X, Zap } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDatabaseValue } from '@/db/useDatabaseValue';
import type { AppDatabase } from '@/db/types';
import { amountToInput, pressAmountKey } from '@/domain/amountInput';
import { formatAmountInput, formatMoney, parseAmount } from '@/domain/money';
import { shortfallFor } from '@/domain/rules';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getEntryOptions, type StoredTransaction } from '@/services/entry';
import { useSnackbar } from '@/stores/snackbar';
import { attempt, errorMessage } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { IconButton } from '@/ui/components/IconButton';
import { ItemIcon } from '@/ui/components/ItemIcon';
import { Keypad } from '@/ui/components/Keypad';
import { SegmentedControl } from '@/ui/components/SegmentedControl';
import { haptic } from '@/ui/haptics';
import { useKeyboardVisible } from '@/ui/hooks/useKeyboardVisible';
import { sizes, spacing, useTheme } from '@/ui/theme';

import { announceSaved, deleteWithUndo } from './announce';
import { CoverSheet, type Shortfall } from './CoverSheet';
import { draftFrom, newDraft, saveDraft, type Draft, type DraftType } from './draft';
import { OptionalFields } from './OptionalFields';

const typeOptions = (['expense', 'income', 'transfer'] as const).map((value) => ({
  value,
  label: fr.types[value],
}));

type TransactionFormProps = {
  initialType: DraftType;
  /** Set when editing: the type cannot change then. */
  existing?: StoredTransaction;
  /** Pre-selected account of a new transaction. */
  initialAccountId?: string;
  onClose: () => void;
};

export function TransactionForm({
  initialType,
  existing,
  initialAccountId,
  onClose,
}: TransactionFormProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const isKeyboardVisible = useKeyboardVisible();
  const [openedAt] = useState(() => Date.now());
  const read = useCallback((db: AppDatabase) => getEntryOptions(db, openedAt), [openedAt]);
  const options = useDatabaseValue(read);
  const { currency, accounts, envelopes } = options;

  const [draft, setDraft] = useState(() =>
    existing
      ? draftFrom(existing, initialType, options)
      : newDraft(initialType, options, initialAccountId),
  );
  // Listed first, so the pre-filled envelope is always visible.
  const [firstEnvelopeId] = useState(draft.envelopeId);
  const [showsOptions, setShowsOptions] = useState(Boolean(existing?.note || existing?.categoryId));
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState<{ draft: Draft; shortfall: Shortfall } | null>(null);

  const change = (changes: Partial<Draft>) => {
    setError(null);
    setDraft((current) => ({ ...current, ...changes }));
  };

  const save = (values: Draft, coverFromEnvelopeId?: string) => {
    const outcome = attempt(() =>
      saveDraft(appContext, values, currency, { id: existing?.id, coverFromEnvelopeId }),
    );
    if (!outcome.ok) {
      haptic('reject');
      if (outcome.violation?.code === 'insufficient_funds') {
        Keyboard.dismiss();
        setRefused({ draft: values, shortfall: outcome.violation });
      } else {
        setRefused(null);
        setError(errorMessage(outcome.violation));
      }
      return;
    }
    haptic('success');
    setRefused(null);
    if (existing) useSnackbar.getState().show({ message: fr.form.updated });
    else announceSaved(values.type, outcome.value, currency);
    onClose();
  };

  const amount = parseAmount(draft.amount, currency) ?? 0;
  const isTransferImpossible = draft.type === 'transfer' && accounts.length < 2;
  const money = (value: number) => formatMoney(value, currency);

  const envelope = envelopes.find((candidate) => candidate.id === draft.envelopeId);
  // When editing, the money of the expense being replaced is available again.
  const givenBack =
    existing && existing.envelopeId === draft.envelopeId
      ? existing.amount - existing.coveredAmount
      : 0;
  const available = (envelope?.balance ?? 0) + givenBack;
  const missing = draft.type === 'expense' && envelope ? shortfallFor(amount, available) : 0;
  const hint =
    draft.type === 'income'
      ? fr.form.incomeHint
      : draft.type !== 'expense'
        ? ''
        : !envelope
          ? fr.form.unavailableEnvelope
          : missing > 0
            ? fr.form.missing(envelope.name, money(missing))
            : fr.form.remaining(envelope.name, money(available - amount));

  const orderedEnvelopes = [...envelopes].sort(
    (a, b) => Number(b.id === firstEnvelopeId) - Number(a.id === firstEnvelopeId),
  );
  const showsTemplates = !existing && draft.type === 'expense' && draft.amount === '';
  const accountChips = (selectedId: string | null, onSelect: (id: string) => void) =>
    accounts.map((account) => (
      <Chip
        key={account.id}
        label={account.name}
        selected={account.id === selectedId}
        onPress={() => onSelect(account.id)}
      />
    ));

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.xs,
          paddingBottom: insets.bottom + spacing.sm,
        },
      ]}
    >
      <View style={styles.header}>
        <IconButton icon={X} label={fr.actions.close} onPress={onClose} />
        <AppText variant="subtitle" accessibilityRole="header" style={styles.title}>
          {existing ? `${fr.form.editTitle} · ${fr.types[draft.type]}` : fr.form.newTitle}
        </AppText>
        {existing ? (
          <IconButton
            icon={Trash2}
            label={fr.actions.delete}
            color="expense"
            onPress={() => {
              if (deleteWithUndo(existing.id)) onClose();
            }}
          />
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      <View style={styles.padded}>
        {!existing && (
          <SegmentedControl
            options={typeOptions}
            value={draft.type}
            onChange={(type) => change({ type })}
          />
        )}
        <View style={styles.amount}>
          <AppText
            variant="display"
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityLiveRegion="polite"
            style={styles.tabular}
          >
            {formatAmountInput(draft.amount, currency)}
          </AppText>
          <AppText variant="caption" color={missing > 0 ? 'expense' : 'textMuted'}>
            {hint}
          </AppText>
        </View>
      </View>

      <ScrollView
        style={styles.fields}
        contentContainerStyle={styles.fieldsContent}
        keyboardShouldPersistTaps="handled"
      >
        {showsTemplates && options.templates.length > 0 && (
          <ChoiceGroup label={fr.form.templates}>
            {options.templates.map((template) => {
              const source = envelopes.find((candidate) => candidate.id === template.envelopeId);
              return (
                <Chip
                  key={`${template.envelopeId}:${template.amount}:${template.note}`}
                  label={template.note || (source?.name ?? '')}
                  detail={money(template.amount)}
                  icon={<Zap size={sizes.iconSm} color={colors.warning} />}
                  onPress={() =>
                    save({
                      ...newDraft('expense', options),
                      amount: amountToInput(template.amount, currency),
                      envelopeId: template.envelopeId,
                      accountId: template.accountId,
                      note: template.note,
                    })
                  }
                />
              );
            })}
          </ChoiceGroup>
        )}

        {draft.type === 'expense' && (
          <ChoiceGroup label={fr.form.envelope}>
            {orderedEnvelopes.map((candidate) => (
              <Chip
                key={candidate.id}
                label={candidate.name}
                detail={money(candidate.balance)}
                icon={<ItemIcon icon={candidate.icon} color={candidate.color} />}
                selected={candidate.id === draft.envelopeId}
                onPress={() => change({ envelopeId: candidate.id })}
              />
            ))}
          </ChoiceGroup>
        )}

        {draft.type === 'transfer' ? (
          isTransferImpossible ? (
            <AppText color="textMuted">{fr.form.needTwoAccounts}</AppText>
          ) : (
            <>
              <ChoiceGroup label={fr.form.fromAccount}>
                {accountChips(draft.accountId, (accountId) => change({ accountId }))}
              </ChoiceGroup>
              <ChoiceGroup label={fr.form.toAccount}>
                {accountChips(draft.toAccountId, (toAccountId) => change({ toAccountId }))}
              </ChoiceGroup>
            </>
          )
        ) : (
          <ChoiceGroup label={fr.form.account}>
            {accountChips(draft.accountId, (accountId) => change({ accountId }))}
          </ChoiceGroup>
        )}

        <Button
          variant="ghost"
          icon={showsOptions ? ChevronUp : ChevronDown}
          label={showsOptions ? fr.form.lessOptions : fr.form.moreOptions}
          onPress={() => setShowsOptions((shown) => !shown)}
        />
        {showsOptions && (
          <OptionalFields
            draft={draft}
            categories={options.categories}
            onChange={change}
            now={openedAt}
          />
        )}
      </ScrollView>

      <View style={styles.padded}>
        {error && (
          <AppText color="expense" accessibilityLiveRegion="assertive" style={styles.error}>
            {error}
          </AppText>
        )}
        {!isKeyboardVisible && (
          <Keypad
            currency={currency}
            onKey={(key) => change({ amount: pressAmountKey(draft.amount, key, currency) })}
            onClear={() => change({ amount: '' })}
          />
        )}
        <Button
          label={fr.form.save}
          disabled={amount === 0 || isTransferImpossible}
          onPress={() => save(draft)}
        />
      </View>

      {refused && (
        <CoverSheet
          shortfall={refused.shortfall}
          envelopes={envelopes}
          currency={currency}
          onCover={(envelopeId) => save(refused.draft, envelopeId)}
          onReduce={(reduced) => {
            change({ ...refused.draft, amount: amountToInput(reduced, currency) });
            setRefused(null);
          }}
          onClose={() => setRefused(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs },
  headerSpacer: { width: sizes.touchTarget },
  title: { flex: 1, textAlign: 'center' },
  padded: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  amount: { alignItems: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  fields: { flex: 1 },
  fieldsContent: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  error: { textAlign: 'center' },
});
