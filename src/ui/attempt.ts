import { RuleError, type RuleViolation } from '@/domain/rules';
import { fr } from '@/i18n/fr';

/** `violation` is null when something unexpected failed. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; violation: RuleViolation | null };

/** Runs an action for a screen. A refusal by a rule is an answer; anything else is logged. */
export function attempt<T>(action: () => T): Outcome<T> {
  try {
    return { ok: true, value: action() };
  } catch (error) {
    if (error instanceof RuleError) return { ok: false, violation: error.violation };
    console.error(error);
    return { ok: false, violation: null };
  }
}

export const errorMessage = (violation: RuleViolation | null): string =>
  fr.errors[violation?.code ?? 'unexpected'];
