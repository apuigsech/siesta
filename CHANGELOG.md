# Releases

## 0.17.0

- Start with the simplest solution that meets the agreed outcome. Explain extra work
  through a current need, material risk or a commitment that would be costly to reverse.
- Keep speculative work out of plans and reviews. Workers can challenge additions,
  and reviewers can flag needless complexity while preserving required safeguards.
- Use existing retrospectives to check what scope changes and simplifications actually did.
  No new settings, review rounds or state migration. Refresh the installed GitHub sync
  script with the skills. Only its version changed.

## 0.16.0

- Generate a private, standalone [Visibility & Control dashboard](skills/siesta/references/dashboard.md)
  in English or Spanish with `siesta dashboard`. Inspect roadmaps, sessions, dependency
  paths, decisions, delivery order, activity and recorded costs. Optionally import GitHub PRs.
- Review checkpoint replies and merge order offline, then use the existing CLI checks.
- Pause new work by project, roadmap or epic. Inspect with `siesta pauses` and apply
  a reviewed proposal with `siesta pauses FILE --apply`. Running processes continue.
  Upgrade all coordinators and refresh the installed sync script together.

## 0.15.0

- Opt in to a [Project Lead](skills/siesta/references/lead.md) for multiple
  roadmap PMs in one repository. Share worker capacity, track dependencies,
  recover PM assignments and route decisions through one checkpoint.
- Order delivery PRs using fetched Git paths and pin the queue to integration,
  PR URLs and heads. Existing approval rules still apply.
- Upgrade all coordinator sessions and refresh the installed sync script together.
  Existing repositories keep their current workflow until `lead.enabled` is set.

## 0.14.0

- Rank human decisions by deadlines, dependency slack and affected work in the CLI,
  mobile checkpoint and Slack preview. Explicit holds protect starts and merge checks.
- Refuse rollback to a truncated journal and overlapping attempts for the same operation kind.
  Refresh the installed sync script.

## 0.13.0

- Rank eligible work by critical path and reach, with an opt-out to roadmap order.
- Forecast spend across active and proposed launches. Refresh the installed sync script.

## 0.12.0

- Recover coordination state from a local journal. Track external attempts and resume
  interrupted work without silently relaunching pending operations. See [recovery](skills/siesta/references/recovery.md).
- Refresh the installed sync script. Keep the Git common directory with its journal.

## 0.11.1

- Pin the integration branch in repository configuration. Require approved criteria and
  dependencies to survive delivery. Show an invalid profile even when the log claims readiness.
- Add optional worker heartbeats, recover missing usage from provider evidence and preserve
  checkpoint number history. Refresh the installed sync script as for earlier releases.

## 0.11.0

- Export an offline mobile checkpoint, validate answers and optionally exchange a Slack thread
  with a specified human. No automatic sending.
- Coordinate local checkouts through an explicit workspace manifest. Block missing dependencies,
  cancelled upstream work and cycles. See [coordination](skills/siesta/references/coordination.md).
- Update the sync script in configured projects.

## 0.10.0

- Set optional spend, review-share and duration limits. Record measured usage, human time,
  defects, rework and marginal reviewer contributions.
- Refine upcoming sketches before acceptance. Require independent product evidence for named
  scenarios and optionally a reviewer from a different model family.
- Read [measurement and validation](skills/siesta/references/measurement.md) and refresh the sync script.

## 0.9.0

- Add a dependency-free CLI for validation, scheduling, reservations, identifier allocation,
  reconciliation and delivery merge preflight. Existing concurrency limits remain in force by default.
- Run the coordinator from the main checkout with the repository configuration on integration.
  See [Core](skills/siesta/references/core.md). Refresh any installed copy of the sync script.

## 0.8.1

- Exclude missing profiles from ready work. Require positive evidence to infer review closure.
- Take merge authority only from the repository. Move any intentional local PM merge grant
  into the reviewed repository configuration through setup.
- Refresh the repository copy of the GitHub sync script when upgrading Siesta.
