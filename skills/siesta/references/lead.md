# Project Lead protocol

Use this mode when several roadmaps share one integration branch. Run one Lead in
the main checkout. All PMs use that coordinator checkout for Core and share its
Git common directory. Each PM still has its own log and workers. A workspace of
independent clones keeps separate coordinators, budgets and merge queues.

## Enable the role

Add the following to the reviewed repository configuration through `siesta-setup`.
The default is off. Local, machine and profile settings cannot switch it on or off.

```yaml
lead:
  enabled: true
  shared_paths: [contracts, package.json]
```

`roles.lead` selects the Lead's harness, model and effort. The human's merge
authority, approval rules and existing capacity limits stay in force. Before
changing modes, reconcile outstanding operations, stop old coordinators and
upgrade all sessions together. To disable, drain pending merges, retire the
PMs with evidence, clear the queue and remove the block through setup.

Run the commands below from the coordinator checkout. `siesta` means the
[Core executable](core.md). Read JSON from a private file or pass `-` for stdin.

## Inspect the project

Run `siesta lead` after fetching. It is read-only. For each roadmap, inspect
`pm`, `next`, `assignments`, `dispatch`, `held` and `decisions`. The top-level
`dependencies` lists outstanding edges between roadmaps. `queue` is the last
published order. `checkpoint` is the combined, prioritized list. Investigate
`orphaned` PMs and `errors` before launching anything. `siesta resume` includes
the same report under `lead` plus detailed job and receipt information.

## Reserve and recover PM sessions

Choose a unique, stable session id before launch. Run `siesta pm -` with one JSON
object. For example, reserve the PM for roadmap `site`.

```sh
echo '{"action":"start","roadmap":"site","session":"site-01"}' | siesta pm -
```

Open the session through the harness only on `execute: true`. The CLI records
intent and never creates a process. A replay returns false. If the response
is lost, check for that exact session. A second id cannot take a reserved roadmap.

Once the PM connects, it or its supervisor reports a heartbeat at least once
a minute while working. If an automatic heartbeat is unavailable, confirm the
live session and renew before dispatch or a merge.

```sh
echo '{"action":"heartbeat","roadmap":"site","session":"site-01"}' | siesta pm -
siesta lead
siesta claim form --pm site-01
```

A reservation that has never reported is `starting`. After two minutes without
a signal, verify the session. A timeout blocks new PM actions and preserves
ownership. If the session is alive, reconnect it and renew. Only after confirming
that the session has ended or never launched, record the actual evidence.

```sh
echo '{"action":"stop","roadmap":"site","session":"site-01","evidence":"Harness reported exit for site-01"}' | siesta pm -
```

Start its replacement with a new id. Read `pm-site.md` under `paths.notes` and
[resume](recovery.md) existing assignments. Worker reservations, attempts and
unanswered questions survive the handoff. Session ids prevent accidental
misrouting within a trusted clone. They do not authenticate callers.

## Share capacity

Run `siesta next` or `siesta lead`. Only live PMs of active or accepted roadmaps
receive new work. Among eligible roadmaps, fewer open assignments wins, then
the least recent turn, then the configured scheduling order. A busy roadmap
can use spare slots. Holds and rejected candidates consume no new slots.
Claims recheck these rules under the writer lock.

Append `--pm <session>` to `claim`, `release`, `begin` and `verify-merge`.
For example, `siesta begin launch.json --pm site-01` starts a worker attempt
under the [usual receipt protocol](recovery.md). Keep `--workspace <manifest>`
when checking external dependencies. Never reassign a worker on a timeout.

## Order delivery PRs

Fetch the integration commit and all current PR heads. Read `source.commit` and
`queue.revision` from `siesta lead`. Pass the entire intended order to
`siesta queue queue.json`. The first revision is zero. Replace the placeholders
with full commit hashes from the local clone.

```json
{
  "base": "<integration>",
  "revision": 0,
  "entries": [
    {"epic":"form","pr":"https://github.com/acme/site/pull/42","head":"<form-head>"},
    {"epic":"inbox","pr":"https://github.com/acme/site/pull/43","head":"<inbox-head>"}
  ]
}
```

Queue one delivery at a time per epic. Core derives changed paths from each
branch's merge base, including both sides of renames. A PR waits for earlier
entries from its roadmap, entries touching the same file and, if it touches a
shared path, earlier entries touching any shared path. `shared_paths` is one
shared group of exact repository-relative files or directories, without globs
or trailing slashes. Other roadmaps can proceed independently.

The result includes `files`, `shared` and `waitsFor` per entry. A changed
integration commit invalidates the queue. A new head or PR URL needs a new
entry. A stale revision cannot overwrite another update. Submit an empty list
to clear the queue. Review the full host list each time. Core only sees the
entries the Lead supplies and does not change host settings.

1. For a PR with an empty `waitsFor`, the owning PM checks the live head and
   runs `siesta verify-merge proof.json --pm site-01` with [full evidence](core.md#preflight-for-delivery-pull-requests).
2. Before requesting the host merge, use `siesta begin merge.json --pm site-01`.
   Use `kind` equal to `merge`, the PR URL as `target`, a unique `id`, the claimed
   `epic` and the full proof object under `proof`. This checks the queue and the
   evidence again under the writer lock. Only proceed on `execute: true`.
3. Re-read the live base and head. Follow `siesta-merge`, pin the head and use
   host protections. Record the outcome with `finish`. Until every pending merge
   has evidence, the queue cannot be rewritten. Resolve uncertain outcomes before
   retrying. Fetch, recheck and republish after any merge or change of head.

The queue covers epic and spike deliveries. Coordinate recording-only changes
with the Lead separately under the existing recording rules.

## Bring one checkpoint to the human

The Lead is the sole writer of the main checkpoint. PMs report questions in
their logs and notify the Lead. Include an optional `roadmaps` list in the
[checkpoint metadata](attention.md). Core adds the roadmaps of directly
blocked epics and downstream work. One item can appear in several PMs'
`decisions` while keeping one id and one answer. Roadmap labels alone never
block unrelated work. Confirm the human source and apply each answer through
the checkpoint procedure before releasing its holds.
