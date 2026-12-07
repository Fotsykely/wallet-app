import { useDatabaseValue } from '@/db/useDatabaseValue';
import { fr } from '@/i18n/fr';
import { appContext } from '@/services/appContext';
import { getSettings, setSoftMode } from '@/services/settings';
import { attempt } from '@/ui/attempt';
import { AppText } from '@/ui/components/AppText';
import { Card } from '@/ui/components/Card';
import { SwitchRow } from '@/ui/components/SwitchRow';

/** R2: strict by default. */
export function OverspendingCard() {
  const { softMode } = useDatabaseValue(getSettings);

  return (
    <Card>
      <AppText variant="subtitle" accessibilityRole="header">
        {fr.settings.overspending}
      </AppText>
      <SwitchRow
        label={fr.settings.softMode}
        hint={fr.settings.softModeHint}
        value={softMode}
        onChange={(value) => attempt(() => setSoftMode(appContext, value))}
      />
    </Card>
  );
}
