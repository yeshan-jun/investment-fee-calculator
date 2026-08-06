# Investment Fee Calculator

## Project Introduction

Investment Fee Calculator is a responsive, browser-based tool for comparing the long-term effect of investment fees. It is designed for people who want more than a simple percentage calculation. A small annual charge can reduce a portfolio in two different ways: money is deducted directly, and the deducted amount no longer participates in future compound growth. This project calculates both effects and presents them separately.

The tool compares two fee structures against the same investment plan and the same no-fee baseline. It can model fund expense ratios, financial advisor fees, investment platform charges, annual fixed costs, transaction fees, upfront charges, exit charges, and annual fee caps. The result is a practical comparison that helps a user evaluate two funds, two advisors, two platforms, or two account structures.

The entire project is built with plain HTML, CSS, and JavaScript. It has no runtime dependency, no account system, and no required build step. It can be published directly through GitHub Pages or served from any standard static web server.

## What It Does

The calculator accepts an initial investment, a monthly contribution, an investment period, an expected annual return, a currency, and contribution timing. The same investment assumptions are then applied to Scenario A and Scenario B.

Each scenario can include three recurring percentage fees: a fund expense ratio, an advisor fee, and a platform fee. It can also include an annual fixed fee. A collapsed “More fees” section adds an annual fee cap, a fixed transaction fee, a percentage transaction fee, an upfront percentage fee, an upfront fixed charge, an exit percentage fee, and an exit fixed charge.

The calculation produces the ending balance for both scenarios and a no-fee baseline. It reports direct fees paid, lost compound growth, total fee drag, the share of potential wealth lost, and an annualized cost effect. A line chart shows portfolio balances by year. A comparison table provides the detailed values, while a headline sentence identifies the scenario that leaves more money invested.

Results update immediately when an input changes. The user can copy a text summary, create a shareable URL containing the selected inputs, or download a CSV file with yearly balances and cumulative fees.

## How To Use

1. Enter the initial amount that is already available to invest.
2. Enter the amount that will be contributed each month.
3. Choose the number of years and the expected annual gross return.
4. Select a currency for display formatting.
5. Choose whether monthly contributions are added at the start or end of each month.
6. Enter the recurring and fixed fees for Scenario A.
7. Enter the recurring and fixed fees for Scenario B.
8. Open “More fees” when either option includes transaction charges, fee caps, upfront costs, or exit costs.
9. Read the comparison sentence and ending balances.
10. Review direct fees and lost compound growth separately in the fee breakdown table.
11. Use the chart to see how the difference develops over time.
12. Copy the result, share the configured URL, or download the yearly CSV data.

The Reset button restores the original demonstration values. All inputs can be changed repeatedly without reloading the page.

## Supported Formats

This project does not require uploaded files. It accepts numeric values through standard form controls and formats results in several common currencies: USD, EUR, GBP, CAD, AUD, SGD, JPY, and INR.

Percentage values are entered as familiar percentages. For example, a fund expense ratio of `0.05` means `0.05%`, while an advisor fee of `1` means `1%`. Money fields accept decimal numbers. The annual fee cap can be left blank when no cap applies.

The downloadable result uses CSV format. Each row represents one year and includes the no-fee balance, Scenario A balance, Scenario A cumulative direct fees, Scenario B balance, and Scenario B cumulative direct fees. Shared calculations use URL query parameters, allowing another visitor to open the same configuration without an account or stored server record.

## Technical Details

The financial engine is contained in `js/calculator.js`. It exports deterministic functions for validation, monthly simulation, scenario comparison, and currency formatting. The browser interface in `js/app.js` reads the form, converts displayed percentages to decimal rates, runs the comparison, renders the result table, draws the Canvas chart, synchronizes URL state, and implements copy, share, and CSV actions.

The simulator converts the annual return into an effective monthly growth factor. Recurring percentage fees are also converted into a monthly rate. For every month, the calculator applies the contribution according to the selected timing, subtracts transaction charges, applies investment growth, subtracts recurring percentage and fixed charges, and respects the configured annual cap. Upfront costs are applied before the first month, while exit costs are applied after the final month.

The no-fee baseline uses the same deposits, timing, duration, and return assumptions. Total fee drag is the difference between the no-fee ending balance and the fee-adjusted ending balance. Lost compound growth is total fee drag minus direct fees.

The project includes Node.js tests using the built-in `node:test` runner. The tests cover zero-fee behavior, effective annual compounding, recurring percentage fees, fixed fees, annual caps, contribution charges, contribution timing, upfront and exit charges, invalid values, SEO markup, PWA assets, repository metadata, and README requirements.

The Progressive Web App uses `manifest.webmanifest` and `service-worker.js`. The Service Worker precaches the complete application shell. On later visits it requests the network first, stores successful responses, and uses the cached version when the network request fails.

## Project Structure

```text
investment-fee-calculator/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   └── calculator.js
├── icons/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
├── tests/
│   ├── calculator.test.js
│   └── project-files.test.js
├── manifest.webmanifest
├── service-worker.js
├── repo.config.json
├── package.json
├── LICENSE
└── README.md
```

## Deployment

No compilation is required. To deploy with GitHub Pages, create a public repository named `investment-fee-calculator`, copy all project files to the main branch, open the repository settings, select Pages, and publish from the root of the main branch. The intended public address is:

`https://yeshan-jun.github.io/investment-fee-calculator/`

For local testing, run:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`. A local server is recommended because Service Workers are not available when the page is opened directly from the file system.

To run the automated test suite, use Node.js 20 or newer and execute:

```bash
npm test
```

The project contains no npm dependencies, so an install command is not required.

## Repository

The planned repository is:

`https://github.com/yeshan-jun/investment-fee-calculator`

Repository settings are included in `repo.config.json`. The configuration defines the repository name, public visibility, GitHub Pages homepage, project description, technology stack, default branch, and focused topics. The header button on the website links to this repository with a `nofollow` relationship as requested.

## Privacy

All calculations run locally in the visitor’s browser. Investment amounts, contribution values, return assumptions, and fee settings are not submitted to an application server. The project does not require registration, login, cookies, cloud storage, or a database.

When a user selects Share calculation, the current non-default values are encoded into the page URL. Anyone who receives that URL can read those values from the query string. Copy result places a text summary in the browser clipboard, and Download CSV creates the file locally with the browser Blob API.

## License

> This project is released under the MIT License.

See the `LICENSE` file for the complete license text.

## reference

The calculator structure and fee categories were informed by public investor education and fund analysis materials:

- U.S. Securities and Exchange Commission, Mutual Fund and ETF Fees and Expenses: https://www.sec.gov/resources-for-investors/investor-alerts-bulletins/ib_mutualfundfees
- Investor.gov, Understanding Fees: https://www.investor.gov/introduction-investing/getting-started/understanding-fees
- FINRA Fund Analyzer methodology and data sources: https://www.finra.org/investors/tools-and-calculators/fund-analyzer-methodology-data-sources

These references support the distinction between recurring operating expenses, shareholder charges, account costs, advisor fees, and other investment expenses. The project uses a transparent educational simulation and exposes its assumptions through the interface and source code.
