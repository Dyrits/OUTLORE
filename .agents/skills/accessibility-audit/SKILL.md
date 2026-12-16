---
name: accessibility-audit
description: "Audit web interfaces for accessibility barriers and verify fixes. Use for accessibility reviews of pages or user journeys that need automated findings triaged and keyboard or screen-reader behavior checked."
metadata:
  forks: "addyosmani/agent-skills/skills/accessibility-engineering"
---

# Accessibility audit

## Set the scope

Identify the requested routes, components, and user journeys. Include relevant states such as open dialogs, validation errors, and dynamic updates. Read the project's accessibility requirements through `AGENTS.md`. If no conformance target is specified, describe the criteria used for the audit without treating them as a project agreement.

## Collect evidence

Run an available automated accessibility checker against the rendered states in scope. Prefer the project's existing command or browser integration. Record the tool and version when available, command or procedure, target, state, and report location or output. Interpret the exit status according to the tool's documented behavior. An execution failure, missing or unreadable report, or run against the wrong state leaves that scope unchecked. Confirm valid output before reporting zero findings.

Reproduce reported violations in the affected state using the browser, DOM, or accessibility tree as appropriate. Mark unconfirmed candidates as such and record the evidence for false positives. Prioritize confirmed issues by user impact. A blocked essential task comes before an issue with a usable workaround. Record the affected users, location and state, reproduction steps, observed and expected behavior, and applicable criterion when known.

Run manual checks on the relevant journeys when the tools are available.

- Use keyboard only. Check focus visibility and order, control activation, and widget keys. For dialogs, check where focus goes on open, how users exit, and where focus returns.
- Use an actual screen reader with a named browser and assistive technology combination. Check navigation by headings and landmarks, the names and states of controls, and announcements for errors and dynamic updates.
- Inspect contrast, zoom or reflow, and other visual states where relevant to the scope.

State which manual checks were performed and what happened. Record unrun checks with the reason and steps needed to complete them. A DOM or accessibility-tree inspection gives structural evidence. Screen-reader output requires an actual screen-reader run.

## Remediate and report

When fixes are in scope, address confirmed findings at their source. Prefer native controls and semantics where they fit. Rerun the affected automated checks and manual reproductions and record what changed. Keep confirmed unresolved findings and unverified fixes visible.

Return a report with scope, prioritized findings and dispositions, reproducible check results, and open coverage. If a repository report is requested, find its home through `AGENTS.md` or the project's existing audit or verification documents. If there is no existing home, use `documentation/accessibility-audit.md` or an unused neighboring path. Preserve earlier reports and add a discovery line to `AGENTS.md` when you create or adopt a record. For each claim, name the evidence it rests on so reviewers can rerun it. Limit conclusions to the checked scope and method. Automated results alone cannot establish accessibility conformance.
