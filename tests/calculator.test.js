import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareScenarios,
  formatCurrency,
  simulateInvestment,
  validatePlan,
} from '../js/calculator.js';

const basePlan = {
  initialInvestment: 100_000,
  monthlyContribution: 0,
  years: 1,
  annualReturnRate: 0,
  contributionTiming: 'end',
};

const noFees = {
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
};

test('zero-fee simulation preserves principal when return is zero', () => {
  const result = simulateInvestment({ ...basePlan, fees: noFees });
  assert.equal(result.endingBalance, 100_000);
  assert.equal(result.directFees, 0);
});

test('monthly compounding reproduces the supplied effective annual return', () => {
  const result = simulateInvestment({
    ...basePlan,
    annualReturnRate: 0.07,
    fees: noFees,
  });
  assert.ok(Math.abs(result.endingBalance - 107_000) < 0.01);
});

test('a one percent annual recurring fee reduces a flat portfolio by one percent', () => {
  const result = simulateInvestment({
    ...basePlan,
    fees: { ...noFees, fundFeeRate: 0.01 },
  });
  assert.ok(Math.abs(result.endingBalance - 99_000) < 0.01);
  assert.ok(Math.abs(result.directFees - 1_000) < 0.01);
});

test('fixed annual fees are distributed across months', () => {
  const result = simulateInvestment({
    ...basePlan,
    fees: { ...noFees, annualFixedFee: 1_200 },
  });
  assert.ok(Math.abs(result.endingBalance - 98_800) < 0.01);
  assert.ok(Math.abs(result.directFees - 1_200) < 0.01);
});

test('annual fee cap limits recurring percentage and fixed fees', () => {
  const result = simulateInvestment({
    ...basePlan,
    fees: {
      ...noFees,
      fundFeeRate: 0.02,
      annualFixedFee: 1_200,
      feeCap: 600,
    },
  });
  assert.ok(Math.abs(result.endingBalance - 99_400) < 0.01);
  assert.ok(Math.abs(result.directFees - 600) < 0.01);
});

test('transaction fees reduce each contribution and are counted directly', () => {
  const result = simulateInvestment({
    initialInvestment: 0,
    monthlyContribution: 100,
    years: 1,
    annualReturnRate: 0,
    contributionTiming: 'end',
    fees: { ...noFees, tradeFeeFixed: 2, tradeFeeRate: 0.01 },
  });
  assert.equal(result.endingBalance, 1_164);
  assert.equal(result.directFees, 36);
});

test('start-of-month contributions finish higher than end-of-month contributions', () => {
  const common = {
    initialInvestment: 0,
    monthlyContribution: 1_000,
    years: 1,
    annualReturnRate: 0.12,
    fees: noFees,
  };
  const start = simulateInvestment({ ...common, contributionTiming: 'start' });
  const end = simulateInvestment({ ...common, contributionTiming: 'end' });
  assert.ok(start.endingBalance > end.endingBalance);
});

test('upfront and exit fees are included in direct fees', () => {
  const result = simulateInvestment({
    ...basePlan,
    fees: {
      ...noFees,
      upfrontFeeRate: 0.01,
      upfrontFeeFixed: 100,
      exitFeeRate: 0.01,
      exitFeeFixed: 100,
    },
  });
  assert.ok(Math.abs(result.endingBalance - 97_811) < 0.01);
  assert.ok(Math.abs(result.directFees - 2_189) < 0.01);
});

test('comparison separates direct fees, lost growth, and total fee drag', () => {
  const comparison = compareScenarios(
    {
      initialInvestment: 100_000,
      monthlyContribution: 500,
      years: 30,
      annualReturnRate: 0.07,
      contributionTiming: 'end',
    },
    { ...noFees, fundFeeRate: 0.0005 },
    { ...noFees, fundFeeRate: 0.0075, advisorFeeRate: 0.01 },
  );

  assert.ok(comparison.scenarioA.endingBalance > comparison.scenarioB.endingBalance);
  assert.ok(comparison.scenarioB.directFees > comparison.scenarioA.directFees);
  assert.ok(comparison.scenarioB.lostGrowth > 0);
  assert.ok(
    Math.abs(
      comparison.scenarioB.totalFeeDrag -
        (comparison.scenarioB.directFees + comparison.scenarioB.lostGrowth),
    ) < 0.02,
  );
  assert.equal(comparison.winner, 'A');
});

test('validation rejects invalid years, rates, and contribution timing', () => {
  assert.throws(
    () => validatePlan({ ...basePlan, years: 0 }),
    /years/i,
  );
  assert.throws(
    () => validatePlan({ ...basePlan, annualReturnRate: -1 }),
    /return/i,
  );
  assert.throws(
    () => validatePlan({ ...basePlan, contributionTiming: 'middle' }),
    /timing/i,
  );
});

test('currency formatter supports user-selected ISO currencies', () => {
  assert.equal(formatCurrency(1234.5, 'USD'), '$1,234.50');
  assert.match(formatCurrency(1234.5, 'EUR'), /1,234\.50|1\.234,50/);
});
