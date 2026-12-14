# Visibility & Control

Run the dashboard in the checkout your coordinator uses. It creates a private,
standalone HTML file. Open it in a browser with JavaScript enabled on desktop or
mobile. It needs no server, accounts or external assets.

```sh
umask 077
out=$(mktemp -d)
siesta dashboard --lang en > "$out/siesta.html"
echo "$out/siesta.html"
```

If the executable is not linked, replace `siesta` with
`node /path/to/siesta/skills/siesta/scripts/siesta.mjs`. Use `--lang es` for
Spanish. Otherwise labels follow the project's human language, with browser
detection for `auto`. Project text stays in its original language.

**Keep the output outside Git.** It may contain private checkpoint text, branch
and session names, commit subjects, changed paths and costs. The browser only
opens external links when you follow them. Reloading discards local drafts.

## Read the snapshot

The dashboard uses the same integration ref, local reservations and planning
rules as the coordinator. It does not fetch. Refresh your refs and regenerate it
when work changes. Pass `--workspace manifest.json` to evaluate external
dependencies against the same [workspace](coordination.md) as the planner.

| View | What to check |
| --- | --- |
| Overview | Completed epics and spikes on integration, excluding cancellations. Open the critical path or the next batch to see what can start. |
| Sessions | Open a roadmap, then an assignment. A recorded session, a reservation and a fresh activity signal mean different things. Verify stale sessions before reconnecting. |
| Decisions | Review the direct and indirect impact. Only checkpoint questions and hypotheses accept replies. Tracked `waits_for` references are informational. |
| Merge queue | Inspect shared paths and wait order. Only an existing, current [Lead queue](lead.md) can be reordered. |
| Activity | Seven UTC calendar days, including today. The default counts first-parent integration commits. Costs show measured USD, with unknown amounts identified separately. |

A planning error remains visible in the dashboard. Use `siesta validate` and
the report under **Data and checks** before dispatch. The dashboard can still
show the affected records while scheduling is stopped.

## Include pull requests

Optionally export PR observations from GitHub. Replace `main` with the configured
integration branch. The dashboard also accepts the array on stdin via `--prs -`.

```sh
gh pr list --base main --state all --limit 500 \
  --json number,title,url,baseRefName,state,isDraft,files,mergedAt > "$out/prs.json"
siesta dashboard --prs "$out/prs.json" > "$out/siesta.html"
```

The count covers open PRs in that export. The chart switches to imported merges
by merge date. Increase the limit for busy repositories. Results and file lists
may be partial. Shared filenames suggest a review order. Git and the host still
determine conflicts and eligibility. Imported observations never join the
verified queue automatically.

## Review and apply

For example, pause the website roadmap while leaving messaging available.
Open **Export** and inspect the JSON. Download only the proposals you want.
Run the matching commands in the original clone using the actual download paths.

| Proposal | Command | Result |
| --- | --- | --- |
| Pause or resume | `siesta pauses pauses.json --apply` | Replaces the complete pause set after checking repository, integration commit, pause revision and IDs. |
| Checkpoint replies | `siesta answers answers.json` | Checks the digest and IDs. [Verify the human source](coordination.md) before recording an answer. |
| Queue order | `siesta queue queue.json` | Rechecks the revision, base and Git objects and recomputes overlaps. It never merges a PR. |

`siesta pauses` shows the current set. A project pause covers every roadmap.
A roadmap pause covers every epic it owns. Removing a parent pause preserves
independent child pauses. Deferring a decision only changes the browser view.

Pauses block new PM starts at the selected level, new reservations, new
operation permits and merge preflight. Existing processes keep running and
retain capacity. Heartbeats, pending outcome verification and `finish` remain
available. If a process must stop immediately, use its host controls.
Upgrade all coordinators sharing the clone before using pauses. Older versions
do not enforce them. After applying a change, regenerate the dashboard.
