import {
  assertAmount,
  findCoverSources,
  parseIncomeRules,
  planMonthlyFill,
  RuleError,
  shortfallFor,
  splitIncome,
} from '../rules';

describe('rules', () => {
  it('refuses an invalid amount with a typed violation', () => {
    expect(() => assertAmount(10)).not.toThrow();
    expect(() => assertAmount(0)).toThrow(RuleError);
    expect(() => assertAmount(0)).toThrow('invalid_amount');
  });

  it.each([
    [100, 150, 0],
    [150, 150, 0],
    [200, 150, 50],
    // An envelope already overdrawn: only this expense needs covering.
    [200, -30, 200],
  ])('R2: spending %i from %i misses %i', (amount, balance, expected) => {
    expect(shortfallFor(amount, balance)).toBe(expected);
  });

  it('R2/R3: offers open envelopes with enough money, "À répartir" last', () => {
    const state = (id: string, balance: number, extra = {}) => ({
      id,
      balance,
      isLocked: false,
      isSystem: false,
      ...extra,
    });

    const sources = findCoverSources(
      [
        state('unallocated', 900, { isSystem: true }),
        state('target', 500),
        state('small', 40),
        state('leisure', 100),
        state('transport', 300),
        state('savings', 1000, { isLocked: true }),
      ],
      'target',
      50,
    );

    expect(sources).toEqual(['transport', 'leisure', 'unallocated']);
  });

  it('R5: rounds shares down and never distributes more than the income', () => {
    expect(
      splitIncome(1001, [
        { envelopeId: 'savings', percent: 20 },
        { envelopeId: 'rent', percent: 50 },
      ]),
    ).toEqual([
      { envelopeId: 'savings', amount: 200 },
      { envelopeId: 'rent', amount: 500 },
    ]);
    expect(
      splitIncome(100, [
        { envelopeId: 'a', percent: 80 },
        { envelopeId: 'b', percent: 80 },
        { envelopeId: 'c', percent: 10 },
      ]),
    ).toEqual([
      { envelopeId: 'a', amount: 80 },
      { envelopeId: 'b', amount: 20 },
    ]);
    expect(splitIncome(3, [{ envelopeId: 'a', percent: 10 }])).toEqual([]);
  });

  it('R5: ignores malformed stored rules', () => {
    expect(parseIncomeRules('not json')).toEqual([]);
    expect(parseIncomeRules('{"percent": 10}')).toEqual([]);
    expect(
      parseIncomeRules(
        JSON.stringify([
          null,
          { envelopeId: 'a', percent: 0 },
          { envelopeId: 'a', percent: 1.5 },
          { envelopeId: 'a', percent: 101 },
          { percent: 10 },
          { envelopeId: 'ok', percent: 10 },
        ]),
      ),
    ).toEqual([{ envelopeId: 'ok', percent: 10 }]);
  });

  it('tops envelopes up to their target, in order, while money remains', () => {
    const candidates = [
      { id: 'done', monthlyTarget: 100, allocatedThisPeriod: 100 },
      { id: 'partly', monthlyTarget: 100, allocatedThisPeriod: 40 },
      { id: 'emptied', monthlyTarget: 100, allocatedThisPeriod: -20 },
      { id: 'last', monthlyTarget: 100, allocatedThisPeriod: 0 },
    ];

    expect(planMonthlyFill(170, candidates)).toEqual([
      { envelopeId: 'partly', amount: 60 },
      { envelopeId: 'emptied', amount: 100 },
      { envelopeId: 'last', amount: 10 },
    ]);
    expect(planMonthlyFill(-50, candidates)).toEqual([]);
  });
});
