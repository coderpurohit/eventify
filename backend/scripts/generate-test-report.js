/* eslint-disable no-console */
/**
 * Turns Jest's JSON output (test-report/results.json) and the coverage summary into a readable
 * Markdown report at test-report/TEST_REPORT.md. Nothing is hard-coded: run `npm run test:report`
 * to produce a report from a real test run.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const resultsPath = path.join(root, 'test-report', 'results.json');
const coveragePath = path.join(root, 'coverage', 'coverage-summary.json');

if (!fs.existsSync(resultsPath)) {
  console.error('No test-report/results.json found. Run "npm run test:report" instead of running this script directly.');
  process.exit(1);
}

const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
const lines = [];
const pct = (n) => `${n.toFixed(2)}%`;

lines.push('# Eventify Backend: Test Report', '');
lines.push(`Generated: ${new Date().toISOString()}`, '');
lines.push('| Metric | Value |', '| --- | --- |');
lines.push(`| Test suites | ${results.numPassedTestSuites} passed / ${results.numTotalTestSuites} total |`);
lines.push(`| Tests | ${results.numPassedTests} passed, ${results.numFailedTests} failed, ${results.numPendingTests} skipped / ${results.numTotalTests} total |`);
lines.push(`| Result | ${results.success ? 'PASS' : 'FAIL'} |`, '');

if (fs.existsSync(coveragePath)) {
  const total = JSON.parse(fs.readFileSync(coveragePath, 'utf8')).total;
  lines.push('## Coverage', '', '| Statements | Branches | Functions | Lines |', '| --- | --- | --- | --- |');
  lines.push(`| ${pct(total.statements.pct)} | ${pct(total.branches.pct)} | ${pct(total.functions.pct)} | ${pct(total.lines.pct)} |`, '');
}

lines.push('## Results by suite', '');
for (const suite of results.testResults) {
  const name = path.relative(root, suite.name);
  lines.push(`### ${name}`, '');
  const byGroup = new Map();
  for (const t of suite.assertionResults) {
    const group = t.ancestorTitles.join(' › ') || '(top level)';
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group).push(t);
  }
  for (const [group, tests] of byGroup) {
    lines.push(`**${group}**`, '');
    for (const t of tests) {
      const mark = t.status === 'passed' ? 'PASS' : t.status === 'failed' ? 'FAIL' : 'SKIP';
      lines.push(`- ${mark}: ${t.title}`);
    }
    lines.push('');
  }
}

const out = path.join(root, 'test-report', 'TEST_REPORT.md');
fs.writeFileSync(out, lines.join('\n'));
console.log(`Wrote ${path.relative(root, out)}`);
