// Lighthouse gate: every individual run must score 100 in all four categories.
// Needs a local Chrome and the Node version Lighthouse 13.9.1 asks for.
//   npm install --no-save lighthouse@13.9.1
//   node scripts/check-performance.mjs [url] [outDir] [--warm]
// LIGHTHOUSE_CLI may point to a lighthouse cli/index.js installed elsewhere.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const warm = args.includes('--warm');
const [url = 'https://ahmedaelghareeb.github.io/my_portfolio/', outDir = `lh-${Date.now()}`] =
  args.filter((arg) => !arg.startsWith('--'));
const runs = 5;
const cli = process.env.LIGHTHOUSE_CLI
  ?? path.join(path.dirname(createRequire(import.meta.url).resolve('lighthouse/package.json')), 'cli', 'index.js');
const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
fs.mkdirSync(outDir, { recursive: true });

function lighthouse(device, prefix, profile) {
  const flags = ['--headless=new', profile && `--user-data-dir=${profile}`].filter(Boolean).join(' ');
  const options = [cli, url, '--quiet', '--output=json', '--output=html', `--output-path=${prefix}`, `--chrome-flags=${flags}`];
  if (device === 'desktop') options.push('--preset=desktop');
  if (profile) options.push('--disable-storage-reset');
  const file = `${prefix}.report.json`;
  fs.rmSync(file, { force: true });
  const proc = spawnSync(process.execPath, options, { encoding: 'utf8', timeout: 180_000 });
  if (!fs.existsSync(file)) throw new Error(`No report for ${prefix}: ${proc.stderr}`);
  // On Windows, Chrome profile cleanup can fail after a valid report was written.
  if (proc.status !== 0) console.warn(`lighthouse exited ${proc.status} for ${prefix}`);
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (report.runtimeError || report.configSettings.formFactor !== device) throw new Error(`Invalid report ${prefix}`);
  return report;
}

function measure(report) {
  const audit = (id) => report.audits[id]?.numericValue;
  const requests = report.audits['network-requests']?.details?.items ?? [];
  const observed = report.audits.metrics?.details?.items?.[0] ?? {};
  return {
    ...Object.fromEntries(categories.map((id) => [id, Math.round(report.categories[id].score * 100)])),
    FCP: Math.round(audit('first-contentful-paint')),
    LCP: Math.round(audit('largest-contentful-paint')),
    CLS: +audit('cumulative-layout-shift').toFixed(4),
    TBT: Math.round(audit('total-blocking-time')),
    SI: Math.round(audit('speed-index')),
    TTFB: Math.round(requests.find((item) => item.resourceType === 'Document')?.serverResponseTime
      ?? audit('server-response-time')),
    observedFCP: Math.round(observed.observedFirstContentfulPaint),
    bytes: audit('total-byte-weight'),
    requests: requests.length,
    cached: requests.filter((item) => item.statusCode === 200 && item.transferSize === 0).length,
  };
}

const results = [];
for (const device of ['mobile', 'desktop']) {
  let profile;
  if (warm) {
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lh-warm-'));
    lighthouse(device, path.join(outDir, `prime-${device}`), profile);
  }
  for (let run = 1; run <= runs; run++) {
    const row = { device, run, ...measure(lighthouse(device, path.join(outDir, `${device}-${run}`), profile)) };
    results.push(row);
    console.log(JSON.stringify(row));
  }
}

const summary = {};
for (const device of ['mobile', 'desktop']) {
  const scores = results.filter((row) => row.device === device).map((row) => row.performance).sort((a, b) => a - b);
  summary[device] = {
    min: scores[0], max: scores.at(-1), median: scores[Math.floor(scores.length / 2)],
    average: scores.reduce((sum, score) => sum + score, 0) / scores.length,
  };
}
const failed = results.filter((row) => categories.some((id) => row[id] < 100));
fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify({ url, warm, summary, results }, null, 2));
console.log(JSON.stringify(summary));
console.log(failed.length ? `FAIL: ${failed.length} of ${results.length} runs below 100` : 'PASS');
process.exitCode = failed.length ? 1 : 0;
