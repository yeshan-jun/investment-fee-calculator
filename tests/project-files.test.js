import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const read = (file) => readFileSync(join(root, file), 'utf8');

const requiredFiles = [
  'index.html',
  'css/styles.css',
  'js/app.js',
  'manifest.webmanifest',
  'service-worker.js',
  'icons/favicon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'README.md',
  'LICENSE',
  'repo.config.json',
];

test('all required project files exist', () => {
  for (const file of requiredFiles) {
    assert.ok(existsSync(join(root, file)), `${file} is missing`);
  }
});

test('index contains required SEO metadata and variable comments', () => {
  const html = read('index.html');
  assert.match(html, /<title>Investment Fee Calculator[^<]*<\/title>/i);
  assert.match(html, /<meta\s+name="description"\s+content="[^"]+"/i);
  assert.match(
    html,
    /<link\s+rel="canonical"\s+href="https:\/\/yeshan-jun\.github\.io\/investment-fee-calculator\/"/i,
  );
  for (let i = 1; i <= 9; i += 1) {
    assert.match(html, new RegExp(`<!-- VARIABLE${i} -->`));
  }
  const lastVariable = html.indexOf('<!-- VARIABLE9 -->');
  const headClose = html.indexOf('</head>');
  assert.ok(lastVariable > -1 && headClose > lastVariable);
  assert.ok(headClose - lastVariable < 80, 'VARIABLE comments must be immediately before </head>');
});

test('header GitHub button is nofollow and footer contains copyright only', () => {
  const html = read('index.html');
  assert.match(
    html,
    /href="https:\/\/github\.com\/yeshan-jun\/investment-fee-calculator"[^>]*rel="[^"]*nofollow[^"]*"/i,
  );
  const footerMatch = html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/i);
  assert.ok(footerMatch);
  const footerText = footerMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.match(footerText, /©|copyright/i);
  assert.ok(!/<a\b/i.test(footerMatch[1]), 'footer must not contain links');
});

test('page provides core calculator inputs, result actions, and accessible status regions', () => {
  const html = read('index.html');
  const ids = [
    'initial-investment',
    'monthly-contribution',
    'investment-years',
    'annual-return',
    'scenario-a-fund-fee',
    'scenario-b-fund-fee',
    'comparison-summary',
    'results-table-body',
    'growth-chart',
    'copy-result',
    'share-result',
    'download-csv',
  ];
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /aria-live="polite"/i);
  assert.match(html, /type="module"\s+src="\.\/js\/app\.js"/i);
});


test('application avoids blocking browser APIs and guards optional observers', () => {
  const app = read('js/app.js');
  assert.doesNotMatch(app, /\balert\s*\(/);
  assert.match(app, /if \('ResizeObserver' in window\)/);
});

test('manifest and service worker implement a complete network-first PWA shell', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name, 'Investment Fee Calculator');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512'));

  const sw = read('service-worker.js');
  for (const file of [
    './',
    './index.html',
    './css/styles.css',
    './js/calculator.js',
    './js/app.js',
    './manifest.webmanifest',
    './icons/favicon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/apple-touch-icon.png',
  ]) {
    assert.ok(sw.includes(`'${file}'`) || sw.includes(`"${file}"`), `${file} not precached`);
  }
  const fetchIndex = sw.indexOf('fetch(request)');
  const cacheIndex = sw.indexOf('caches.match(request)');
  assert.ok(fetchIndex > -1, 'Service Worker must request the network');
  assert.ok(cacheIndex > fetchIndex, 'cache fallback must occur after the network attempt');
});

test('README contains all requested sections and at least 600 English words', () => {
  const readme = read('README.md');
  const headings = [
    'Project Introduction',
    'What It Does',
    'How To Use',
    'Supported Formats',
    'Technical Details',
    'Project Structure',
    'Deployment',
    'Repository',
    'Privacy',
    'License',
    'reference',
  ];
  for (const heading of headings) {
    assert.match(readme, new RegExp(`^##?\\s+${heading}$`, 'im'));
  }
  const words = readme.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) ?? [];
  assert.ok(words.length >= 600, `README has only ${words.length} English words`);
  assert.match(readme, /> This project is released under the MIT License\./);
});

test('repo.config.json uses the required repository metadata', () => {
  const config = JSON.parse(read('repo.config.json'));
  assert.deepEqual(config, {
    repo_name: 'investment-fee-calculator',
    description:
      'Compare fund, advisor, platform, trading, and fixed investment fees to see their long-term effect on portfolio growth.',
    visibility: 'public',
    homepage: 'https://yeshan-jun.github.io/investment-fee-calculator/',
    topics: [
      'investment-fee-calculator',
      'financial-calculator',
      'expense-ratio-calculator',
      'advisor-fee-calculator',
      'fee-drag',
      'compound-growth',
      'github-pages',
      'pwa',
    ],
    default_branch: 'main',
    create_readme: false,
    source_stack: 'html + css + js',
    pages_stack: 'html + css + js',
  });
});
