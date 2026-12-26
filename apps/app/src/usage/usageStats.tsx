import type { UsagePeriod, UsageReport } from "@outlore/contracts";
import { Text, View } from "react-native";
import { exactCountOf } from "../foundation/formatting";
import { countedOf } from "../foundation/labels";
import { makeThemedStyles } from "../foundation/theme";
import { tooltipOf } from "../ui/pointer";
import { type BudgetLine, budgetsWithinOf } from "./usageAllowanceLabels";
import { compactCountOf, costBasisOf, ownTokensOf, usageCostTextOf } from "./usageFormat";
import { areTokensUnreportedOf, periodWordsOf } from "./usageLabels";
import { useUsageStyles } from "./usageStyles";

/** One figure of the page in a card: what it is, the figure, and what it comes from. */
function StatCard({
  caption,
  exact,
  isShared = false,
  title,
  value,
}: {
  caption: string;
  exact?: string | undefined;
  /** Whether the card shares a row with others, and so takes its share of the width. */
  isShared?: boolean;
  title: string;
  value: string;
}) {
  const local = useLocalStyles();
  const shared = useUsageStyles();
  return (
    <View style={[shared.card, local.card, isShared && local.shared]}>
      <Text style={shared.meta}>{title}</Text>
      <Text
        accessibilityLabel={exact}
        accessibilityRole="header"
        style={local.value}
        {...(exact === undefined ? {} : tooltipOf(exact))}
      >
        {value}
      </Text>
      <Text style={shared.meta}>{caption}</Text>
    </View>
  );
}

/**
 * The period's headline figures (budget-control, Reserves usage page): the cost with where it comes from, the tokens
 * without cache reads, and how many budgets are within their limit. A narrow window shows the cost's card alone, with
 * the tokens and counts under it; its budgets are listed below.
 */
export function UsageStats({
  budgets,
  chosenDay,
  isWide,
  period,
  report,
}: {
  budgets: ReadonlyArray<BudgetLine> | null;
  chosenDay: string | null;
  isWide: boolean;
  period: UsagePeriod;
  report: UsageReport;
}) {
  const local = useLocalStyles();
  const { amounts } = report;
  const words = periodWordsOf(period, report.period.firstDay, report.period.lastDay, chosenDay);
  const tokens = ownTokensOf(amounts);
  // An empty period has no tokens to count: it reads "No usage", as the cost does. Turns that reported no count read
  // "Unavailable", not zero.
  const hasTurns = amounts.turns > 0;
  const isCounted = hasTurns && !areTokensUnreportedOf(report);
  const counted = [
    countedOf(amounts.turns, "turn"),
    countedOf(report.quests, "quest"),
    countedOf(report.threads, "thread"),
  ];
  const basis = costBasisOf(amounts);
  const cost = {
    caption: basis === null ? "USD" : `${basis}, USD`,
    title: `Cost, ${words}`,
    value: usageCostTextOf(amounts),
  };
  if (!isWide) {
    const tokenWords = isCounted ? `${compactCountOf(tokens)} tokens without cache reads` : "Tokens unavailable";
    const from = hasTurns ? `${tokenWords}, in ${counted.join(", ")}` : counted.join(", ");
    return <StatCard {...cost} caption={`${from}. ${cost.caption}`} />;
  }
  const { total, within } = budgetsWithinOf(budgets ?? []);
  return (
    <View style={local.cards}>
      <StatCard {...cost} isShared />
      <StatCard
        caption={counted.join(", ")}
        exact={isCounted ? `${exactCountOf(tokens)} tokens without cache reads` : undefined}
        isShared
        title="Tokens without cache reads"
        value={!hasTurns ? "No usage" : isCounted ? compactCountOf(tokens) : "Unavailable"}
      />
      {budgets !== null && (
        <StatCard
          caption={total === 0 ? "Budgets are set in the Workshop" : "within limit"}
          isShared
          title="Budgets"
          value={total === 0 ? "None set" : `${within} of ${total}`}
        />
      )}
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts }) => ({
  card: { gap: 6 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  shared: { flexBasis: 200, flexGrow: 1 },
  value: { color: colors.text, fontFamily: fonts.sans, fontSize: 28, fontWeight: "700" },
}));
