# Resuming a roadmap

Fetch integration and worker refs in the coordinator clone first. Run `siesta resume`
for a read-only handoff. Run `siesta resume --apply` to verify and replay the local
journal, repair the cache, remove finished reservations and adopt observed active work.
Append `--workspace /absolute/manifest.json` for external dependencies. The command
returns the next batch but never starts a duplicate worker or sends a network request.

1. Reopen the returned PM logs and checkpoint. Compare integration, branch, worktree,
   session, review stage, PRs and last heartbeat with the live harness and host.
2. Resolve `verify-operation` first. For `inspect-launch` look for existing sessions
   and branches even if the previous coordinator never logged them. For `verify-session`
   verify that the old session actually ended. A heartbeat older than two minutes
   expires the activity signal only. Never transfer ownership on a timeout.
3. Reconnect live sessions. Continue reviews and re-checks at the reported round.
   A ready item still requires fresh host evidence and all merge checks. Respect
   pauses, budget stops, missing profiles and human decisions. Consult the worker
   report and resume a confirmed ended session in its existing worktree.
4. Refresh the PM log, run `next` and reserve each new launch with `claim`.

When the [Project Lead](lead.md) is enabled, only the Lead runs apply mode.
The `lead` field includes PM ownership, stale sessions and the delivery queue.
A replacement PM inherits the existing jobs and pending receipts for its roadmap.

## Operations that can outlive a session

After claiming work, give each attempt a durable id and a stable target. Before a launch,
PR creation or another external operation, run `siesta begin attempt.json` with e.g.

```json
{"id":"cart-start-1","epic":"cart","kind":"launch","target":"cart/session-1"}
```

Perform the separately authorized action only if `execute` is true. Record its receipt
with `siesta finish receipt.json` immediately afterwards.

```json
{"id":"cart-start-1","status":"done","evidence":"worker-session-001"}
```

If a session dies between those calls, inspect the host for the original target.
Record `done` if found. Use `absent` only with positive evidence the operation had
no effect, then retry with a fresh id. Leave uncertain attempts pending. A repeated
id never returns another permit and a second id for the same target cannot bypass
a pending or completed attempt. Use a distinct target for each intentional new session.
These receipts track work. They do not authorize actions or guarantee an external
provider will perform an action exactly once.

## Storage

All linked worktrees use one coordinator and the same private Git common directory.
Each successful change commits an immutable, checksummed delta in `siesta/journal/`
before replacing `siesta/state.json`. The first entry imports the old format.
Keep this directory and the private PM notes together when backing up. Do not mix
old and new writers or store secrets in receipts. Independent clones have separate
state. No registration is published to GitHub.

Apply mode can recover a writer lock for a known dead local PID. An unknown host,
live process, leftover recovery lock or damaged journal requires inspection. Restore
from backup if necessary. Never discard unknown reservations or edit history.
