const DEFAULT_FEES = Object.freeze({
  fundFeeRate: 0,
  advisorFeeRate: 0,
  platformFeeRate: 0,
  annualFixedFee: 0,
  feeCap: null,
  tradeFeeFixed: 0,
  tradeFeeRate: 0,
  upfrontFeeRate: 0,
  upfrontFeeFixed: 0,
  exitFeeRate: 0,
  exitFeeFixed: 0,
});

const EPSILON = 1e-9;

function assertFiniteNumber(value, label, minimum = -Infinity, maximum = Infinity) {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError(`${label} must be a finite number between ${minimum} and ${maximum}.`);
  }
}

export function validatePlan(plan) {
  if (!plan || typeof plan !== 'object') {
    throw new TypeError('Plan is required.');
  }

  assertFiniteNumber(plan.initialInvestment, 'Initial investment', 0);
  assertFiniteNumber(plan.monthlyContribution, 'Monthly contribution', 0);
  assertFiniteNumber(plan.years, 'Years', 1, 100);
  if (!Number.isInteger(plan.years)) {
    throw new RangeError('Years must be a whole number.');
  }
  assertFiniteNumber(plan.annualReturnRate, 'Annual return rate', -0.999999, 10);

  if (!['start', 'end'].includes(plan.contributionTiming)) {
    throw new RangeError('Contribution timing must be start or end.');
  }

  return true;
}

export function validateFees(fees = {}) {
  const normalized = { ...DEFAULT_FEES, ...fees };
  const rateFields = [
    ['Fund fee rate', normalized.fundFeeRate],
    ['Advisor fee rate', normalized.advisorFeeRate],
    ['Platform fee rate', normalized.platformFeeRate],
    ['Trade fee rate', normalized.tradeFeeRate],
    ['Upfront fee rate', normalized.upfrontFeeRate],
    ['Exit fee rate', normalized.exitFeeRate],
  ];

  for (const [label, value] of rateFields) {
    assertFiniteNumber(value, label, 0, 0.999999);
  }

  const fixedFields = [
    ['Annual fixed fee', normalized.annualFixedFee],
    ['Trade fixed fee', normalized.tradeFeeFixed],
    ['Upfront fixed fee', normalized.upfrontFeeFixed],
    ['Exit fixed fee', normalized.exitFeeFixed],
  ];

  for (const [label, value] of fixedFields) {
    assertFiniteNumber(value, label, 0);
  }

  if (normalized.feeCap !== null && normalized.feeCap !== undefined && normalized.feeCap !== '') {
    assertFiniteNumber(normalized.feeCap, 'Annual fee cap', 0);
  } else {
    normalized.feeCap = null;
  }

  const recurringRate =
    normalized.fundFeeRate + normalized.advisorFeeRate + normalized.platformFeeRate;
  if (recurringRate >= 1) {
    throw new RangeError('Combined recurring annual fee rate must be below 100%.');
  }

  return normalized;
}

function chargeFromBalance(balance, requestedFee) {
  const fee = Math.min(Math.max(requestedFee, 0), Math.max(balance, 0));
  return {
    fee,
    balance: Math.max(balance - fee, 0),
  };
}

function addContribution(balance, contribution, fees) {
  if (contribution <= 0) {
    return { balance, fee: 0, netContribution: 0 };
  }

  const requestedFee = fees.tradeFeeFixed + contribution * fees.tradeFeeRate;
  const fee = Math.min(requestedFee, contribution);
  const netContribution = contribution - fee;

  return {
    balance: balance + netContribution,
    fee,
    netContribution,
  };
}

export function simulateInvestment(input) {
  const plan = {
    initialInvestment: input?.initialInvestment,
    monthlyContribution: input?.monthlyContribution,
    years: input?.years,
    annualReturnRate: input?.annualReturnRate,
    contributionTiming: input?.contributionTiming,
  };
  validatePlan(plan);
  const fees = validateFees(input?.fees);

  const months = plan.years * 12;
  const grossMonthlyFactor = Math.pow(1 + plan.annualReturnRate, 1 / 12);
  const recurringAnnualRate = fees.fundFeeRate + fees.advisorFeeRate + fees.platformFeeRate;
  const recurringMonthlyRate = 1 - Math.pow(1 - recurringAnnualRate, 1 / 12);
  const monthlyFixedFee = fees.annualFixedFee / 12;

  const upfrontRequested =
    fees.upfrontFeeFixed + plan.initialInvestment * fees.upfrontFeeRate;
  const upfront = chargeFromBalance(plan.initialInvestment, upfrontRequested);
  let balance = upfront.balance;
  let directFees = upfront.fee;
  let investedContributions = plan.initialInvestment - upfront.fee;
  let yearlyRecurringFees = 0;
  const yearly = [];

  for (let month = 1; month <= months; month += 1) {
    if ((month - 1) % 12 === 0) yearlyRecurringFees = 0;

    if (plan.contributionTiming === 'start') {
      const contribution = addContribution(balance, plan.monthlyContribution, fees);
      balance = contribution.balance;
      directFees += contribution.fee;
      investedContributions += contribution.netContribution;
    }

    balance *= grossMonthlyFactor;

    const requestedRecurringFee = balance * recurringMonthlyRate + monthlyFixedFee;
    const remainingCap =
      fees.feeCap === null ? Infinity : Math.max(fees.feeCap - yearlyRecurringFees, 0);
    const recurringCharge = chargeFromBalance(
      balance,
      Math.min(requestedRecurringFee, remainingCap),
    );
    balance = recurringCharge.balance;
    directFees += recurringCharge.fee;
    yearlyRecurringFees += recurringCharge.fee;

    if (plan.contributionTiming === 'end') {
      const contribution = addContribution(balance, plan.monthlyContribution, fees);
      balance = contribution.balance;
      directFees += contribution.fee;
      investedContributions += contribution.netContribution;
    }

    if (month % 12 === 0) {
      yearly.push({
        year: month / 12,
        balance,
        directFees,
      });
    }
  }

  const exitRequested = fees.exitFeeFixed + balance * fees.exitFeeRate;
  const exit = chargeFromBalance(balance, exitRequested);
  balance = exit.balance;
  directFees += exit.fee;

  if (yearly.length > 0) {
    yearly[yearly.length - 1] = {
      ...yearly[yearly.length - 1],
      balance,
      directFees,
    };
  }

  const totalDeposited = plan.initialInvestment + plan.monthlyContribution * months;

  return {
    endingBalance: Number(balance.toFixed(10)),
    directFees: Number(directFees.toFixed(10)),
    investedContributions: Number(investedContributions.toFixed(10)),
    totalDeposited: Number(totalDeposited.toFixed(10)),
    netGain: Number((balance - totalDeposited).toFixed(10)),
    yearly,
  };
}

function enrichScenario(result, baseline, years) {
  const totalFeeDrag = Math.max(baseline.endingBalance - result.endingBalance, 0);
  const lostGrowth = Math.max(totalFeeDrag - result.directFees, 0);
  const retainedShare = baseline.endingBalance > EPSILON
    ? result.endingBalance / baseline.endingBalance
    : 1;
  const effectiveAnnualCost = years > 0 && retainedShare > 0
    ? 1 - Math.pow(retainedShare, 1 / years)
    : 0;

  return {
    ...result,
    totalFeeDrag,
    lostGrowth,
    potentialWealthLostRate:
      baseline.endingBalance > EPSILON ? totalFeeDrag / baseline.endingBalance : 0,
    effectiveAnnualCost,
  };
}

export function compareScenarios(plan, scenarioA, scenarioB) {
  validatePlan(plan);
  const baseline = simulateInvestment({ ...plan, fees: DEFAULT_FEES });
  const rawA = simulateInvestment({ ...plan, fees: scenarioA });
  const rawB = simulateInvestment({ ...plan, fees: scenarioB });
  const enrichedA = enrichScenario(rawA, baseline, plan.years);
  const enrichedB = enrichScenario(rawB, baseline, plan.years);
  const difference = Math.abs(enrichedA.endingBalance - enrichedB.endingBalance);
  const winner =
    Math.abs(enrichedA.endingBalance - enrichedB.endingBalance) < 0.005
      ? 'tie'
      : enrichedA.endingBalance > enrichedB.endingBalance
        ? 'A'
        : 'B';

  return {
    baseline,
    scenarioA: enrichedA,
    scenarioB: enrichedB,
    difference,
    winner,
  };
}

export function formatCurrency(value, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export const feeDefaults = DEFAULT_FEES;
