"""Break the Reserves page one way at a time and see its tests fail.

Run from a scratch worktree of the end state, with its own bun install: python3 mutations.py <worktree>
"""
import pathlib
import re
import signal
import subprocess
import sys

root = pathlib.Path(sys.argv[1])
if (root / ".git").is_dir():
    sys.exit("Give a scratch worktree, not the main checkout: this rewrites source files.")
# A terminated run unwinds through the `finally` below, so the source being mutated is put back.
signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
usage = "apps/app/src/usage/"
labels, rows = usage + "usageLabels.ts", usage + "usageAllowanceLabels.ts"
stats, page, allowances = usage + "usageStats.tsx", usage + "usagePage.tsx", usage + "usageAllowances.tsx"
mutations = [
    ("a budget with no limit is listed", rows, "account.limits.cost !== null || account.limits.tokens !== null)", "true)"),
    ("an account's level is its first limit's", rows, "severity[level] > severity[worst] ? level : worst", "worst"),
    ("each global limit counts as a budget", rows, 'budget: "global",', "budget: `global-${unit}`,"),
    ("a reached budget counts as within", rows, 'line.level === "reached"', "false"),
    ("a plan bar draws what is left", rows, "usedPercent: 100 - leftPercentOf(window),", "usedPercent: leftPercentOf(window),"),
    ("a passed reset keeps its use", rows, "currentWindowsOf(planLimits.windows, now)", "planLimits.windows"),
    ("unreported accounts are dropped", rows, "(account.planLimits?.windows.length ?? 0) === 0", "false"),
    ("a chosen day keeps the period's title", labels, "if (chosenDay !== null) return dayLabelOf(chosenDay);", ""),
    ("the page does not pass the chosen day", page, "chosenDay={chosenDay}", "chosenDay={null}"),
    ("a phone shows every card", stats, "if (!isWide) {", "if (false) {"),
    ("the graph leads on a phone", page, "{isWide ? chart : allowances}\n        {isWide ? allowances : chart}", "{chart}\n        {allowances}"),
    ("the Workshop's section repeats the heading", page, "{!isEmbedded && (", "{true && ("),
    ("unreported accounts are not said", allowances, "{unreported.length > 0 && ", "{false && "),
    ("a phone keeps the time column", usage + "usageBreakdown.tsx", "{isWide && (\n        <Text numberOfLines", "{true && (\n        <Text numberOfLines"),
    ("budgets follow the graph on a phone", page, "{isWide ? chart : allowances}\n        {isWide ? allowances : chart}", "<PlanLimits accounts={accounts ?? []} />\n        {chart}\n        <Budgets isGlobalBudgetSet={budgets.isGlobalBudgetSet} lines={budgets.lines} />"),
    ("Tokens does nothing", page, "onChange={setMetric}", "onChange={() => {}}"),
    ("choosing in the legend does nothing", usage + "usageSummary.tsx", "onPress={() => onSelect(filter, label)}", "onPress={() => {}}"),
    # Added after CodeRabbit's review.
    ("the graph draws the raw shares", usage + "usageChart.tsx", "height: heights[index] }", "height: Math.max(2, (segment.value / scale.top) * plotHeight) }"),
    ("a thin segment's height is not taken back", usage + "usageScale.ts", "Math.max(least, height - excess)", "height"),
    ("unreported tokens read as zero", stats, "const isCounted = hasTurns && !areTokensUnreportedOf(report);", "const isCounted = hasTurns;"),
    ("the plan clock is frozen", allowances, "planRowsOf(accounts, useMinuteNow())", "planRowsOf(accounts, Date.now())"),
    ("the graph ignores the metric", usage + "usageChart.tsx", "metricValueOf(entry.amounts, metric) ?? 0", 'metricValueOf(entry.amounts, "Cost") ?? 0'),
    ("the bars' captions ignore the metric", usage + "usageChart.tsx", "dayCaptionOf(day, metric)", 'dayCaptionOf(day, "Cost")'),
]


def tests():
    return subprocess.run(
        ["node", "node_modules/vitest/vitest.mjs", "run", "apps/app/test/usage"],
        cwd=root, capture_output=True, text=True, timeout=200,
    )


# A test run that cannot start would read as every mutation caught, so the unbroken sources must pass first.
baseline = tests()
if baseline.returncode != 0:
    sys.exit("the tests fail before any mutation:\n" + (baseline.stdout + baseline.stderr)[-3000:])
caught = 0
for name, path, old, new in mutations:
    file = root / path
    original = file.read_text()
    assert original.count(old) == 1, (name, original.count(old))
    try:
        file.write_text(original.replace(old, new))
        run = tests()
        failed = run.returncode != 0 and re.search(r"Tests\s+\d+ failed", run.stdout) is not None
        caught += failed
        print("CAUGHT" if failed else "MISSED" if run.returncode == 0 else "ERROR", name)
    finally:
        file.write_text(original)
print(f"{caught}/{len(mutations)} caught")
sys.exit(0 if caught == len(mutations) else 1)
