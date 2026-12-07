import { formatMoney } from '@/domain/money';
import type { RuleViolation } from '@/domain/rules';
import type { Currency } from '@/domain/types';
import { fr } from '@/i18n/fr';
import type { EntryOptions } from '@/services/entry';
import { AppText } from '@/ui/components/AppText';
import { BottomSheet } from '@/ui/components/BottomSheet';
import { Button } from '@/ui/components/Button';
import { Chip } from '@/ui/components/Chip';
import { ChoiceGroup } from '@/ui/components/ChoiceGroup';
import { ItemIcon } from '@/ui/components/ItemIcon';

export type Shortfall = Extract<RuleViolation, { code: 'insufficient_funds' }>;

type CoverSheetProps = {
  shortfall: Shortfall;
  envelopes: EntryOptions['envelopes'];
  currency: Currency;
  onCover: (envelopeId: string) => void;
  onReduce: (amount: number) => void;
  onClose: () => void;
};

/** R2: the expense is refused; offer to take the difference elsewhere, or to spend less. */
export function CoverSheet({
  shortfall,
  envelopes,
  currency,
  onCover,
  onReduce,
  onClose,
}: CoverSheetProps) {
  const money = (amount: number) => formatMoney(amount, currency);
  const target = envelopes.find((envelope) => envelope.id === shortfall.envelopeId);
  const sources = shortfall.coverSourceIds.flatMap(
    (id) => envelopes.find((envelope) => envelope.id === id) ?? [],
  );

  return (
    <BottomSheet title={fr.cover.title(target?.name ?? '')} onClose={onClose}>
      <AppText color="textMuted">
        {fr.cover.detail(money(shortfall.available), money(shortfall.shortfall))}
      </AppText>

      {sources.length > 0 ? (
        <ChoiceGroup label={fr.cover.take} wrap>
          {sources.map((envelope) => (
            <Chip
              key={envelope.id}
              label={envelope.name}
              detail={money(envelope.balance)}
              icon={<ItemIcon icon={envelope.icon} color={envelope.color} />}
              onPress={() => onCover(envelope.id)}
            />
          ))}
        </ChoiceGroup>
      ) : (
        <AppText>{fr.cover.noSource}</AppText>
      )}

      {shortfall.available > 0 && (
        <Button
          variant="secondary"
          label={fr.cover.reduce(money(shortfall.available))}
          onPress={() => onReduce(shortfall.available)}
        />
      )}
      <Button variant="ghost" label={fr.actions.cancel} onPress={onClose} />
    </BottomSheet>
  );
}
