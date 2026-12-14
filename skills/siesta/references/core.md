# Siesta Core

Run `node <installed skills>/siesta/scripts/siesta.mjs` from the main checkout, or use
the `siesta` executable when linked. Requires Git and Node 20+. Output is JSON except for `checkpoint web` and [`dashboard`](dashboard.md), which emit HTML. Exit 0 means
the command completed, 1 means policy or validation failed, and 2 means invalid input or an
operation that could not complete. An empty queue is a successful query.

## Visibility and control

Use [the dashboard](dashboard.md) to review assignments, dependencies, attention,
costs and delivery order offline. Run `siesta pauses` to see project, roadmap and
epic pauses. Apply reviewed proposals with `siesta pauses FILE --apply`. A pause
blocks new permits while keeping in-flight work, heartbeats and recovery intact.

## Coordinating multiple roadmaps

The optional [Project Lead](lead.md) runs one coordinator for several PMs.
Use `lead` for the combined report, `pm` for session ownership and `queue` for
delivery order. In this mode, add `--pm <session>` to `claim`, `release`, `begin`
and `verify-merge`. Capacity is shared across live PMs before applying the
configured priority order. The default single-PM workflow is unchanged.

## Coordinator loop

1. Fetch origin. Run `siesta validate` to check configuration, profiles, phases, dependencies,
   cycles and completed criteria. The coordinator's repository config must match integration.
   Check sparse permissions with setup. An unreadable profile holds its own epic.
2. Run `siesta reconcile`. Inspect untracked active work, pending launches and stale activity.
   For harnesses without native activity reports, a live worker or its launcher can call `siesta heartbeat ID` once per minute while assigned. After two minutes without renewal, `reconcile` flags the reservation as stale. A stale heartbeat is evidence for investigation only. `reconcile --apply` releases claims only
   for completed or cancelled work on integration. A dead worker resumes its original assignment.
3. `siesta next` computes a fresh batch using the [planning rules](#dynamic-planning). Inspect
   `held` and `errors`. Verify prose prerequisites and live sessions before `siesta claim ID`.
   That command rechecks and reserves one candidate, under a single writer lock. After the branch
   and worktree exist, log their identity as usual. Use `siesta release ID` only after confirming
   an interrupted launch never started. It refuses known assignments.
4. `siesta allocate D` reserves a number above fetched Git records and local reservations.
   Other namespaces are `OQ`, `Q` and `H`. Gaps are expected. Custom id formats still use the
   decision reference. `siesta status` returns a read-only snapshot.

The coordination record is local to one clone and shared by linked worktrees in
`<git common dir>/siesta/state.json`. Run one coordinator per clone. A concurrent write
fails with EEXIST. Retry after the writer finishes. After a crash, follow [recovery](recovery.md) and run `resume --apply`. Never discard a
pending launch based on elapsed time. Refresh the snapshot after any change.

## Dynamic planning

`siesta plan` and `siesta next` return the same live calculation. Recompute after each
completion, blocker, reservation, release or budget update. `claim` uses the same planner
under the writer lock. No command changes the accepted plan or starts a process.

`execution.scheduling: critical-path` is the default. Over the local unfinished dependency
graph, each epic ranks by the longest path from it to a leaf, then by distinct descendants,
then by prerequisite spikes and finally by roadmap order. `roadmap` restores the previous
spikes-first ordering. Only eligible candidates take capacity. If the highest ranked item
waits on the human or overlaps another worker, other compatible work can still start.

Optional `estimate_minutes` (positive integer) and `estimate_usd` (nonnegative number)
come from integration. Revise estimates in the plan, never on a delivery branch.
When every unfinished item has a duration, `length` is the precedence-only lower bound
in minutes, assuming the full estimated work remains. Otherwise the unit is epics for
the entire graph. `criticalPath` gives one longest path. `ranking` shows the remaining
path length, slack, reach and warnings for planned items. Proposed work can influence
the forecast but cannot be dispatched. Timing ignores worker contention, external
dependencies, waiting and review overhead unless included in estimates. It is not an ETA.

For a configured spend cap, compare measured spend plus the unspent part of each
active and selected estimate, charging shared work once. A candidate with an estimate
that would exceed the roadmap or epic cap waits in checkpoint mode, or shows a warning
in warn mode. Unknown estimates preserve the measured-only behavior. Estimates never
authorize increases or enforce a provider-side spending cap.

## Capacity

`max_running_workers` limits builders and workers fixing findings. `max_in_review` limits
new intake while review, re-check and ready-to-merge work fills that queue. `max_blocked`
does the same for blocked, paused and human-waiting work. `max_open_epics` bounds every open
assignment including unstarted claims. Running and open limits inherit `max_parallel_epics`
when null. Other null limits are unbounded. Existing work can always drain. A blocked item
retains its resource reservations. In disjoint mode, use slash-separated architecture names
so that e.g. `ui` overlaps `ui/forms`. To keep two builders busy with room for pending work:

```yaml
execution:
  max_running_workers: 2
  max_in_review: 3
  max_blocked: 4
  max_open_epics: 7
```

## Preflight for delivery pull requests

After fetching, pass `siesta verify-merge proof.json` a fresh host and review snapshot.
Use full commit hashes. Use `-` to read JSON from standard input. Example with one
required command and explicit human merge consent:

```json
{
  "epic": "cart", "pr": "https://github.com/acme/shop/pull/42",
  "head": "<head>", "base": "<integration>", "reviewed": "<head>", "validated": "<head>",
  "independent": true, "closed": true, "openFindings": 0,
  "hostPassed": true, "clean": true, "criteriaVerified": true,
  "actions": [], "checks": [
    {"command": "npm test", "passed": true, "head": "<head>", "base": "<integration>"}
  ],
  "approvals": [
    {"action": "merge", "head": "<head>", "pr": "https://github.com/acme/shop/pull/42",
     "source": "Q-3", "said": "Q-3 yes"}
  ]
}
```

Classify every action, including literal repository rules. Include `grants` only for matching
standing approval ids. Exact action matches are supported. Any wider interpretation requires
a human. A policy edit needs separate `policy-change` consent. Changed head means new evidence.
The coordinator verifies provenance from the original channel and checks all rules in
`siesta-merge`. The CLI cross-checks local Git and the supplied assertions. It cannot authenticate
who supplied them or query the host. A passing result is a prerequisite. It performs no merge.
Re-read the live base, pin the head and respect host protections. Recording-only PRs continue
through their separate, narrower procedure.
