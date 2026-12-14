# Prioritizing the human checkpoint

`siesta attention 480` answers which questions matter if the human is away for eight hours.
The positive argument is a horizon in minutes. Omit it to use `checkpoints.horizon_minutes`
(default 480). It does not schedule a reminder, contact anyone or grant approval.

Put one optional, single-line JSON comment immediately below a question in the private
checkpoint. Keep the question, options, reasoning and recommendation readable in the
human's language. Existing files still work without annotations.

```markdown
**Q-4 - Which currency should appear on the invoice?**
<!-- siesta {"blocks":["invoice-ui"],"questions":["OQ-03"],"due":"2031-02-02T11:00:00Z","reversible":false,"recommend":"a"} -->

**a) Billing currency.** (recommended) Matches the ledger.
**b) Display currency.** Matches the catalogue.
```

- `blocks` names local epic ids that must wait. `questions` links `OQ-…` ids to their
  consumers' `waits_for`. A worker logged as waiting for the human on this Q id also counts.
  Use `blocks` only for real dependencies. A linked question holds dispatch, new operations
  and merge checks until the human verifies it and the coordinator updates the checkpoint
  and PM log. The coordinator must tell existing workers to pause at a safe boundary.
  Existing phase, dependency, capacity, budget, approval and scope rules still apply.
- `roadmaps` optionally names roadmap ids for routing, including questions that
  hold no epic. The [Project Lead](lead.md) also sees every roadmap affected
  through a dependency. A label alone leaves dispatch unchanged.
- `due` is an optional absolute UTC deadline to the second. `reversible` is boolean.
  `recommend` is the proposed option or a short suggestion. Never assume a yes.
  Hypotheses are informational. Use a separate question for a genuine blocker.
- `affected` includes direct work and each unfinished local descendant once. This is
  potential impact, not a promise that answering immediately clears every other blocker.
  `meanwhile` lists eligible new starts under current capacity. Use `--workspace` to
  check external eligibility. Impact counts and time estimates stay within this repository.
- With full duration estimates, the latest safe response is the longest remaining
  path overall minus the longest path beginning at a directly held item. Waiting beyond
  that slack extends the model by the difference. For example, with a 90-minute chain
  and an independent 20-minute task the latter can wait 70 minutes. Waiting 120 minutes
  adds 50 minutes. Delays are individual scenarios, never additive. The planner ignores
  resource contention, partial progress and other waits. Unknown times remain null.
- `now` covers a due decision or a hold on a longest path. `soon` covers deadlines or
  exhausted slack within the horizon and untimed holds off the longest path. `later`
  can be batched. `info` comes last. For unlinked questions inspect the text yourself.
  An earlier explicit deadline takes priority over computed slack. Stale answers still
  require a fresh checkpoint. The horizon changes the preview, never the agreed scope.

Apply the order in the PM handoff, the offline form and the Slack preview. Keep ids
stable. Recommendations are never preselected. Use `attention` after a decision,
a new dependency, a change to the expected absence, or an interruption. If no questions
are open it still returns available work.
