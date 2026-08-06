import { compareScenarios, formatCurrency } from './calculator.js';

const form = document.querySelector('#calculator-form');
const formError = document.querySelector('#form-error');
const actionStatus = document.querySelector('#action-status');
const chart = document.querySelector('#growth-chart');
const currencySelect = document.querySelector('#currency');
const inputElements = [...form.querySelectorAll('input, select')];
const defaultValues = Object.fromEntries(inputElements.map((element) => [element.id, element.value]));

let latest = null;
let latestPlan = null;
let latestCurrency = 'USD';
let statusTimer = 0;

const valueOf = (id) => {
  const element = document.querySelector(`#${id}`);
  if (!element) throw new Error(`Missing input: ${id}`);
  const value = Number(element.value);
  if (!Number.isFinite(value)) throw new RangeError(`${element.closest('label')?.querySelector('span')?.textContent ?? id} requires a number.`);
  return value;
};

const optionalValueOf = (id) => {
  const element = document.querySelector(`#${id}`);
  if (!element || element.value.trim() === '') return null;
  const value = Number(element.value);
  if (!Number.isFinite(value)) throw new RangeError('Annual fee cap requires a number.');
  return value;
};

const percentOf = (id) => valueOf(id) / 100;

function readPlan() {
  return {
    initialInvestment: valueOf('initial-investment'),
    monthlyContribution: valueOf('monthly-contribution'),
    years: valueOf('investment-years'),
    annualReturnRate: percentOf('annual-return'),
    contributionTiming: document.querySelector('#contribution-timing').value,
  };
}

function readScenario(prefix) {
  return {
    fundFeeRate: percentOf(`scenario-${prefix}-fund-fee`),
    advisorFeeRate: percentOf(`scenario-${prefix}-advisor-fee`),
    platformFeeRate: percentOf(`scenario-${prefix}-platform-fee`),
    annualFixedFee: valueOf(`scenario-${prefix}-fixed-fee`),
    feeCap: optionalValueOf(`scenario-${prefix}-fee-cap`),
    tradeFeeFixed: valueOf(`scenario-${prefix}-trade-fixed`),
    tradeFeeRate: percentOf(`scenario-${prefix}-trade-rate`),
    upfrontFeeRate: percentOf(`scenario-${prefix}-upfront-rate`),
    upfrontFeeFixed: valueOf(`scenario-${prefix}-upfront-fixed`),
    exitFeeRate: percentOf(`scenario-${prefix}-exit-rate`),
    exitFeeFixed: valueOf(`scenario-${prefix}-exit-fixed`),
  };
}

function formatPercent(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function createMetricRow(label, helper, valueA, valueB) {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td><strong>${label}</strong>${helper ? `<span class="metric-help">${helper}</span>` : ''}</td>
    <td>${valueA}</td>
    <td>${valueB}</td>
  `;
  return row;
}

function renderTable(comparison, currency) {
  const body = document.querySelector('#results-table-body');
  body.replaceChildren(
    createMetricRow('Ending balance', 'Portfolio value after all configured fees', formatCurrency(comparison.scenarioA.endingBalance, currency), formatCurrency(comparison.scenarioB.endingBalance, currency)),
    createMetricRow('Direct fees paid', 'Amounts deducted from contributions or portfolio value', formatCurrency(comparison.scenarioA.directFees, currency), formatCurrency(comparison.scenarioB.directFees, currency)),
    createMetricRow('Lost compound growth', 'Growth the deducted fees no longer earn', formatCurrency(comparison.scenarioA.lostGrowth, currency), formatCurrency(comparison.scenarioB.lostGrowth, currency)),
    createMetricRow('Total fee drag', 'No-fee balance minus ending balance', formatCurrency(comparison.scenarioA.totalFeeDrag, currency), formatCurrency(comparison.scenarioB.totalFeeDrag, currency)),
    createMetricRow('Potential wealth lost', 'Share of the no-fee ending balance', formatPercent(comparison.scenarioA.potentialWealthLostRate), formatPercent(comparison.scenarioB.potentialWealthLostRate)),
    createMetricRow('Effective annual cost', 'Annualized effect relative to the no-fee baseline', formatPercent(comparison.scenarioA.effectiveAnnualCost), formatPercent(comparison.scenarioB.effectiveAnnualCost)),
  );
}

function compactCurrency(value, currency) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function drawChart(comparison, currency) {
  const context = chart.getContext('2d');
  const rect = chart.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 320);
  const height = Math.max(Math.round(rect.height), 240);
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  chart.width = width * ratio;
  chart.height = height * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  const baseline = comparison.baseline.yearly;
  const series = [
    { values: baseline, color: '#7c8aa0', width: 2, dash: [6, 5] },
    { values: comparison.scenarioA.yearly, color: '#167c64', width: 3, dash: [] },
    { values: comparison.scenarioB.yearly, color: '#b45b18', width: 3, dash: [] },
  ];

  if (!baseline.length) return;

  const padding = { top: 18, right: 16, bottom: 34, left: width < 520 ? 48 : 72 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maximum = Math.max(...series.flatMap((item) => item.values.map((point) => point.balance)), 1);
  const minimum = 0;

  context.font = '12px Inter, system-ui, sans-serif';
  context.lineWidth = 1;
  context.textBaseline = 'middle';

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (plotHeight / 4) * i;
    const value = maximum - ((maximum - minimum) / 4) * i;
    context.strokeStyle = '#e4e9f0';
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    context.fillStyle = '#718096';
    context.textAlign = 'right';
    context.fillText(compactCurrency(value, currency), padding.left - 8, y);
  }

  const yearCount = baseline.length;
  const labelEvery = yearCount <= 10 ? 1 : yearCount <= 25 ? 5 : 10;
  baseline.forEach((point, index) => {
    if (point.year !== 1 && point.year !== yearCount && point.year % labelEvery !== 0) return;
    const x = padding.left + (index / Math.max(yearCount - 1, 1)) * plotWidth;
    context.fillStyle = '#718096';
    context.textAlign = index === 0 ? 'left' : index === yearCount - 1 ? 'right' : 'center';
    context.textBaseline = 'top';
    context.fillText(`Y${point.year}`, x, height - padding.bottom + 10);
  });

  for (const item of series) {
    context.strokeStyle = item.color;
    context.lineWidth = item.width;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.setLineDash(item.dash);
    context.beginPath();
    item.values.forEach((point, index) => {
      const x = padding.left + (index / Math.max(yearCount - 1, 1)) * plotWidth;
      const y = padding.top + plotHeight - ((point.balance - minimum) / (maximum - minimum)) * plotHeight;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  }
  context.setLineDash([]);
}

function summaryText(comparison, currency, years) {
  if (comparison.winner === 'tie') {
    return `Both scenarios finish with the same balance after ${years} years.`;
  }
  return `Scenario ${comparison.winner} leaves ${formatCurrency(comparison.difference, currency)} more invested after ${years} years.`;
}

function render(comparison, plan, currency) {
  const summary = summaryText(comparison, currency, plan.years);
  document.querySelector('#comparison-summary').textContent = summary;
  document.querySelector('#comparison-detail').textContent = `No-fee baseline: ${formatCurrency(comparison.baseline.endingBalance, currency)}. Direct fees and lost growth are calculated separately.`;
  document.querySelector('#difference-value').textContent = formatCurrency(comparison.difference, currency);
  document.querySelector('#difference-label').textContent = comparison.winner === 'tie' ? 'same ending balance' : `Scenario ${comparison.winner} finishes higher`;
  document.querySelector('#scenario-a-balance').textContent = formatCurrency(comparison.scenarioA.endingBalance, currency);
  document.querySelector('#scenario-b-balance').textContent = formatCurrency(comparison.scenarioB.endingBalance, currency);
  document.querySelector('#scenario-a-fee-drag').textContent = `${formatCurrency(comparison.scenarioA.totalFeeDrag, currency)} total fee drag`;
  document.querySelector('#scenario-b-fee-drag').textContent = `${formatCurrency(comparison.scenarioB.totalFeeDrag, currency)} total fee drag`;
  renderTable(comparison, currency);
  drawChart(comparison, currency);
}

function buildStateUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  for (const element of inputElements) {
    if (!element.name) continue;
    const defaultValue = defaultValues[element.id];
    if (element.value !== defaultValue && element.value !== '') {
      url.searchParams.set(element.name, element.value);
    }
  }
  return url;
}

function syncUrl() {
  const url = buildStateUrl();
  window.history.replaceState({}, '', url);
}

function calculate() {
  formError.textContent = '';
  try {
    const plan = readPlan();
    const scenarioA = readScenario('a');
    const scenarioB = readScenario('b');
    const currency = currencySelect.value;
    const comparison = compareScenarios(plan, scenarioA, scenarioB);
    latest = comparison;
    latestPlan = plan;
    latestCurrency = currency;
    render(comparison, plan, currency);
    syncUrl();
  } catch (error) {
    latest = null;
    formError.textContent = error instanceof Error ? error.message : 'Check the entered values.';
  }
}

function loadStateFromUrl() {
  const parameters = new URLSearchParams(window.location.search);
  for (const element of inputElements) {
    if (element.name && parameters.has(element.name)) {
      element.value = parameters.get(element.name);
    }
  }
}

function updateCurrencySymbols() {
  const currency = currencySelect.value;
  const symbol = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency;
  document.querySelectorAll('[data-currency-symbol]').forEach((element) => {
    element.textContent = symbol;
  });
}

function setStatus(message) {
  window.clearTimeout(statusTimer);
  actionStatus.textContent = message;
  statusTimer = window.setTimeout(() => {
    actionStatus.textContent = '';
  }, 3000);
}

function buildPlainTextResult() {
  if (!latest || !latestPlan) return '';
  return [
    'Investment Fee Calculator result',
    summaryText(latest, latestCurrency, latestPlan.years),
    `No-fee baseline: ${formatCurrency(latest.baseline.endingBalance, latestCurrency)}`,
    `Scenario A ending balance: ${formatCurrency(latest.scenarioA.endingBalance, latestCurrency)}`,
    `Scenario A direct fees: ${formatCurrency(latest.scenarioA.directFees, latestCurrency)}`,
    `Scenario A lost growth: ${formatCurrency(latest.scenarioA.lostGrowth, latestCurrency)}`,
    `Scenario B ending balance: ${formatCurrency(latest.scenarioB.endingBalance, latestCurrency)}`,
    `Scenario B direct fees: ${formatCurrency(latest.scenarioB.directFees, latestCurrency)}`,
    `Scenario B lost growth: ${formatCurrency(latest.scenarioB.lostGrowth, latestCurrency)}`,
    buildStateUrl().toString(),
  ].join('\n');
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.setAttribute('readonly', '');
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  document.body.append(textArea);
  textArea.select();
  const copied = document.execCommand('copy');
  textArea.remove();
  if (!copied) throw new Error('Copy is unavailable in this browser.');
}

function buildCsv() {
  const rows = [['Year', 'No-fee balance', 'Scenario A balance', 'Scenario A cumulative fees', 'Scenario B balance', 'Scenario B cumulative fees']];
  for (let index = 0; index < latest.baseline.yearly.length; index += 1) {
    rows.push([
      latest.baseline.yearly[index].year,
      latest.baseline.yearly[index].balance.toFixed(2),
      latest.scenarioA.yearly[index].balance.toFixed(2),
      latest.scenarioA.yearly[index].directFees.toFixed(2),
      latest.scenarioB.yearly[index].balance.toFixed(2),
      latest.scenarioB.yearly[index].directFees.toFixed(2),
    ]);
  }
  return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
}

form.addEventListener('input', calculate);
form.addEventListener('change', () => {
  updateCurrencySymbols();
  calculate();
});

window.addEventListener('resize', () => {
  if (latest) drawChart(latest, latestCurrency);
});

if ('ResizeObserver' in window) {
  new ResizeObserver(() => {
    if (latest) drawChart(latest, latestCurrency);
  }).observe(chart.parentElement);
}

document.querySelector('#reset-calculator').addEventListener('click', () => {
  for (const element of inputElements) element.value = defaultValues[element.id];
  updateCurrencySymbols();
  calculate();
  setStatus('Calculator reset.');
});

document.querySelector('#copy-result').addEventListener('click', async () => {
  if (!latest) return;
  try {
    await copyText(buildPlainTextResult());
    setStatus('Result copied.');
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Copy failed.');
  }
});

document.querySelector('#share-result').addEventListener('click', async () => {
  if (!latest) return;
  const url = buildStateUrl().toString();
  try {
    if (navigator.share) {
      await navigator.share({
        title: 'Investment Fee Calculator result',
        text: summaryText(latest, latestCurrency, latestPlan.years),
        url,
      });
      setStatus('Share sheet opened.');
    } else {
      await copyText(url);
      setStatus('Share link copied.');
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    setStatus(error instanceof Error ? error.message : 'Sharing failed.');
  }
});

document.querySelector('#download-csv').addEventListener('click', () => {
  if (!latest) return;
  const blob = new Blob([buildCsv()], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'investment-fee-comparison.csv';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
  setStatus('CSV downloaded.');
});

loadStateFromUrl();
updateCurrencySymbols();
calculate();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {
      // The calculator remains fully usable when Service Worker registration is unavailable.
    });
  });
}
