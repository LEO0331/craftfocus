import { readFileSync } from 'node:fs';
const report = JSON.parse(readFileSync(process.argv[2] || 'lighthouse-report.report.json', 'utf8'));
const floors = { performance: 0.60, accessibility: 0.80, 'best-practices': 0.80, seo: 0.80 };
let failed = false;
for (const [category, floor] of Object.entries(floors)) {
  const score = report.categories?.[category]?.score;
  console.log(category, score, 'minimum', floor);
  if (typeof score !== 'number' || score < floor) failed = true;
}
if (failed) process.exitCode = 1;
