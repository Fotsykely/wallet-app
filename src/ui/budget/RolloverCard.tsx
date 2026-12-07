import { formatMoney } from '@/domain/money';
import type { LocalDate } from '@/domain/periods';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import type { BudgetOverview } from '@/services/budget';
import { closeRollover } from '@/services/rollover';
import { attempt } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Card } from '@/ui/components/Card';

type RolloverCardProps = {
  rollover: NonNullable<BudgetOverview['rollover']>;
  currency: Currency;
  today: LocalDate;
};

/** Start of a budget month: what to do with the leftovers that are not carried over. */
export function RolloverCard({ rollover, currency, today }: RolloverCardProps) {
  const answer = (returnMoney: boolean) =>
    attempt(() => closeRollover(appContext, today, { returnMoney }));

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.budget.rolloverTitle}
      </AppText>
      <AppText color="textMuted">
        {fr.budget.rolloverDescription(
          formatMoney(rollover.total, currency),
          rollover.items.map((item) => item.name).join(', '),
        )}
      </AppText>
      <Button label={fr.budget.rolloverReturn} onPress={() => answer(true)} />
      <Button variant="ghost" label={fr.budget.rolloverKeep} onPress={() => answer(false)} />
    </Card>
  );
}
