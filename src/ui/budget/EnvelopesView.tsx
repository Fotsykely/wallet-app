import { router } from 'expo-router';
import { ListPlus, Percent, Plus, Wand } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AppDatabase } from '@/db/types';
import { useDatabaseValue } from '@/db/useDatabaseValue';
import { UNALLOCATED_ENVELOPE_ID } from '@/domain/constants';
import { formatMoney } from '@/domain/money';
import { fr } from '@/i18n/fr';
import { getBudgetOverview, type BudgetOverview } from '@/services/budget';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';
import { Money } from '@/ui/components/Money';
import { useToday } from '@/ui/hooks/useToday';
import { spacing } from '@/ui/theme';

import { EnvelopeRow } from './EnvelopeRow';
import { FillSheet } from './FillSheet';
import { MoveMoneySheet } from './MoveMoneySheet';
import { RolloverCard } from './RolloverCard';
import { UnallocatedBanner } from './UnallocatedBanner';

type Open =
  | { kind: 'actions'; envelopeId: string }
  | { kind: 'move'; fromId: string; toId: string }
  | { kind: 'fill' }
  | null;

export function EnvelopesView() {
  const today = useToday();
  const read = useCallback((db: AppDatabase) => getBudgetOverview(db, today), [today]);
  const overview = useDatabaseValue(read);
  const [open, setOpen] = useState<Open>(null);
  const { currency, unallocated, availableToSpend, envelopes, fill, rollover } = overview;
  const close = () => setOpen(null);

  return (
    <>
      <UnallocatedBanner
        unallocated={unallocated}
        currency={currency}
        onAllocate={() =>
          setOpen({ kind: 'move', fromId: UNALLOCATED_ENVELOPE_ID, toId: envelopes[0]?.id ?? '' })
        }
      />
      {fill.length > 0 && (
        <Button
          variant="secondary"
          icon={Wand}
          label={fr.budget.fill}
          onPress={() => setOpen({ kind: 'fill' })}
        />
      )}
      {rollover && <RolloverCard rollover={rollover} currency={currency} today={today} />}

      <View accessible style={styles.available}>
        <AppText color="textMuted">{fr.home.availableToSpend}</AppText>
        <Money
          variant="headline"
          amount={availableToSpend}
          currency={currency}
          color={availableToSpend < 0 ? 'expense' : 'text'}
        />
      </View>

      <Card>
        {envelopes.map((envelope) => (
          <EnvelopeRow
            key={envelope.id}
            envelope={envelope}
            currency={currency}
            alertThresholdPercent={overview.alertThresholdPercent}
            showsDetails
            hint={fr.budget.editEnvelope}
            onPress={() => setOpen({ kind: 'actions', envelopeId: envelope.id })}
          />
        ))}
      </Card>
      <Button
        variant="secondary"
        icon={ListPlus}
        label={fr.budget.newEnvelope}
        onPress={() => router.push('/envelope/new')}
      />
      <Button
        variant="ghost"
        icon={Percent}
        label={fr.budget.incomeRules}
        onPress={() => router.push('/income-rules')}
      />

      {open?.kind === 'actions' && (
        <ActionsSheet
          overview={overview}
          envelopeId={open.envelopeId}
          onMove={(fromId, toId) => setOpen({ kind: 'move', fromId, toId })}
          onClose={close}
        />
      )}
      {open?.kind === 'move' && (
        <MoveMoneySheet
          overview={overview}
          initialFromId={open.fromId}
          initialToId={open.toId}
          onClose={close}
        />
      )}
      {open?.kind === 'fill' && <FillSheet overview={overview} onClose={close} />}
    </>
  );
}

type ActionsSheetProps = {
  overview: BudgetOverview;
  envelopeId: string;
  onMove: (fromId: string, toId: string) => void;
  onClose: () => void;
};

function ActionsSheet({ overview, envelopeId, onMove, onClose }: ActionsSheetProps) {
  const envelope = overview.envelopes.find((candidate) => candidate.id === envelopeId);
  if (!envelope) return null;

  return (
    <BottomSheet title={envelope.name} onClose={onClose}>
      <AppText color="textMuted">{formatMoney(envelope.remaining, overview.currency)}</AppText>
      <Button
        icon={Plus}
        label={fr.budget.addMoney}
        onPress={() => onMove(UNALLOCATED_ENVELOPE_ID, envelope.id)}
      />
      <Button
        variant="secondary"
        label={fr.budget.moveMoney}
        onPress={() => onMove(envelope.id, UNALLOCATED_ENVELOPE_ID)}
      />
      <Button
        variant="secondary"
        label={fr.budget.editEnvelope}
        onPress={() => {
          onClose();
          router.push({ pathname: '/envelope/[id]', params: { id: envelope.id } });
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  available: { alignItems: 'center', gap: spacing.xs },
});
