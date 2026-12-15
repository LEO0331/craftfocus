import { readFileSync } from 'node:fs';
const report = JSON.parse(readFileSync(process.argv[2] || 'lighthouse-report.report.json', 'utf8'));
// Initial measured performance: 0.52 on PR #25, run 49448588989.
// Gate major regressions at 0.45; track 0.60 as the next optimization target.
const floors = { performance: 0.45, accessibility: 0.90, 'best-practices': 0.90, seo: 0.90 };
let failed = false;
for (const [category, floor] of Object.entries(floors)) {
  const score = report.categories?.[category]?.score;
  console.log(category, score, 'minimum', floor);
  if (typeof score !== 'number' || score < floor) failed = true;
}
if (report.categories?.performance?.score < 0.60) console.warn('Performance improvement target: 0.60');
if (failed) process.exitCode = 1;
