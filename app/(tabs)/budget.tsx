import { useState } from 'react';

import { fr } from '@/i18n/fr';
import { AccountsView } from '@/ui/budget/AccountsView';
import { EnvelopesView } from '@/ui/budget/EnvelopesView';
import { Screen } from '@/ui/components/Screen';
import { SegmentedControl } from '@/ui/components/SegmentedControl';

const views = [
  { value: 'envelopes', label: fr.budget.envelopes },
  { value: 'accounts', label: fr.budget.accounts },
] as const;

export default function BudgetScreen() {
  const [view, setView] = useState<(typeof views)[number]['value']>('envelopes');

  return (
    <Screen title={fr.tabs.budget}>
      <SegmentedControl options={views} value={view} onChange={setView} />
      {view === 'envelopes' ? <EnvelopesView /> : <AccountsView />}
    </Screen>
  );
}
