import type { MissionDetail, ThreadPanel } from "@outlore/contracts";
import { effortLabel, harnessLabels, modelLabelOf } from "../foundation/formatting";
import { planLimitsSummaryOf } from "../foundation/labels";
import { Row } from "../quests/panelRows";

/**
 * What a thread runs on: its harness, plan limits, model and effort. `panel` is the thread's panel as the host answers
 * it, or null while it is still being read.
 */
export function ThreadCompanions({ panel, thread }: { panel: ThreadPanel | null; thread: MissionDetail["thread"] }) {
  const modelValue = `${modelLabelOf(thread.model)} · ${effortLabel(thread.effort)}`;
  const harnessValue =
    thread.accountId === null
      ? harnessLabels[thread.harness]
      : `${harnessLabels[thread.harness]} · ${thread.accountLabel}`;
  return (
    <>
      <Row icon="chip" label="Harness" mark={thread.harness} value={harnessValue} />
      {panel !== null && <Row icon="chart" label="Plan limits" value={planLimitsSummaryOf(panel.planLimits)} />}
      <Row icon="model" label="Model" value={modelValue} />
    </>
  );
}
