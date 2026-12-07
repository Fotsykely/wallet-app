import { isValidAmount } from './money';

export type RuleViolation =
  | { code: 'invalid_amount' }
  | {
      code: 'insufficient_funds';
      envelopeId: string;
      available: number;
      shortfall: number;
      /** Envelopes that could provide the missing money. */
      coverSourceIds: string[];
    }
  | { code: 'envelope_locked'; envelopeId: string }
  | { code: 'same_envelope' }
  | { code: 'same_account' }
  | { code: 'not_pending'; id: string }
  | { code: 'unknown_record'; id: string }
  | { code: 'missing_name' }
  | { code: 'duplicate_name' }
  | { code: 'system_envelope' }
  | { code: 'has_planned' }
  | { code: 'account_not_empty' }
  | { code: 'last_account' }
  | { code: 'invalid_percent' }
  | { code: 'past_date' }
  | { code: 'invalid_backup' }
  | { code: 'newer_backup' }
  | { code: 'currency_mismatch' };

/** A business rule refused the operation. Nothing was written. */
export class RuleError extends Error {
  constructor(readonly violation: RuleViolation) {
    super(violation.code);
    this.name = 'RuleError';
  }
}

export function assertAmount(amount: number): void {
  if (!isValidAmount(amount)) throw new RuleError({ code: 'invalid_amount' });
}

/** A name must say something and tell items apart. Returns it trimmed. */
export function cleanName(name: string, takenNames: string[]): string {
  const cleaned = name.trim();
  if (!cleaned) throw new RuleError({ code: 'missing_name' });

  const key = cleaned.toLocaleLowerCase('fr');
  if (takenNames.some((taken) => taken.toLocaleLowerCase('fr') === key)) {
    throw new RuleError({ code: 'duplicate_name' });
  }
  return cleaned;
}

/** R2: the money missing to pay `amount` from an envelope holding `balance`. */
export function shortfallFor(amount: number, balance: number): number {
  return Math.max(0, amount - Math.max(0, balance));
}

export type EnvelopeState = {
  id: string;
  balance: number;
  isLocked: boolean;
  isSystem: boolean;
};

/** R2 and R3: open envelopes able to cover a shortfall. "À répartir" is offered last. */
export function findCoverSources(
  envelopes: EnvelopeState[],
  targetId: string,
  shortfall: number,
): string[] {
  return envelopes
    .filter((e) => e.id !== targetId && !e.isLocked && e.balance >= shortfall)
    .sort((a, b) => Number(a.isSystem) - Number(b.isSystem) || b.balance - a.balance)
    .map((e) => e.id);
}

export type EnvelopeShare = { envelopeId: string; amount: number };

/** R5: a share of every income sent straight to an envelope. */
export type IncomeRule = { envelopeId: string; percent: number };

function isIncomeRule(value: unknown): value is IncomeRule {
  if (typeof value !== 'object' || value === null) return false;
  const { envelopeId, percent } = value as Partial<IncomeRule>;
  return (
    typeof envelopeId === 'string' && Number.isInteger(percent) && percent! >= 1 && percent! <= 100
  );
}

/** R5: whole percentages, which together never promise more than the income. */
export function assertIncomeRules(rules: IncomeRule[]): void {
  const total = rules.reduce((sum, rule) => sum + rule.percent, 0);
  if (!rules.every(isIncomeRule) || total > 100) {
    throw new RuleError({ code: 'invalid_percent' });
  }
}

/** Reads stored rules, ignoring anything malformed. */
export function parseIncomeRules(json: string): IncomeRule[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter(isIncomeRule) : [];
  } catch {
    return [];
  }
}

/** R5: shares are rounded down, and never exceed the income. The rest stays to be allocated. */
export function splitIncome(amount: number, rules: IncomeRule[]): EnvelopeShare[] {
  let remaining = amount;
  const shares: EnvelopeShare[] = [];

  for (const rule of rules) {
    const share = Math.min(remaining, Math.floor((amount * rule.percent) / 100));
    if (share <= 0) continue;
    shares.push({ envelopeId: rule.envelopeId, amount: share });
    remaining -= share;
  }
  return shares;
}

export type FillCandidate = { id: string; monthlyTarget: number; allocatedThisPeriod: number };

/**
 * "Fill according to the planned amounts": tops each envelope up to its monthly target, in order,
 * while there is money. Running it twice in a month adds nothing.
 */
export function planMonthlyFill(available: number, candidates: FillCandidate[]): EnvelopeShare[] {
  let remaining = Math.max(0, available);
  const shares: EnvelopeShare[] = [];

  for (const candidate of candidates) {
    const missing = candidate.monthlyTarget - Math.max(0, candidate.allocatedThisPeriod);
    const share = Math.min(missing, remaining);
    if (share <= 0) continue;
    shares.push({ envelopeId: candidate.id, amount: share });
    remaining -= share;
  }
  return shares;
}

/**
 * What an envelope that does not carry over should give back: the money it had when the month
 * started, as far as it is still there. Money added since then stays.
 */
export function rolloverAmount(
  balance: number,
  allocatedSince: number,
  spentSince: number,
): number {
  const atStart = balance - allocatedSince + spentSince;
  return Math.max(0, Math.min(atStart, balance));
}
