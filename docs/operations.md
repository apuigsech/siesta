# Configuration and operations

[Permissions](#permissions) · [Profiles](#profiles) · [File locations](#where-things-live) · [Multi-roadmap coordination](project-lead.md)

## A sample configuration

This example delegates merges to the PM. Omit the merge setting to keep the default of human approval.

A repository is set up for Siesta when it has `.siesta/config.yaml`. The file stores the complete
approved `autonomy`. Other sections hold only what differs from [Siesta's defaults](../skills/siesta/assets/defaults.yaml), which list every key with its
meaning.

```yaml
version: 1

project:
  language:
    human: es                 # checkpoints and meetings in Spanish; documents stay in English

git:
  integration_branch: main
  merge:
    by: pm                    # the project manager merges when nothing blocks

execution:
  before_pr: ["npm test"]

review:
  pull_request:
    reviewers: 2
    perspectives: [correctness, tests]

autonomy:
  waits_for_human: [decision, phase-acceptance, scope-change, merge-without-panel, infra-apply, new-cost, delete, security]
  never: [push-integration-branch, force-push]
  standing_approvals:
    - id: SA-1
      allows: "Choosing the wording of validation errors on the contact form"
      granted: 2026-10-30
      said: "You can choose the wording of validation errors on the contact form."
```

Siesta reads configuration files in order of increasing precedence.

1. Siesta's defaults.
2. Your machine's file: `~/.config/siesta/config.yaml`.
3. The repository's file: `.siesta/config.yaml`, committed.
4. A profile, `.siesta/profiles/<name>.yaml`, committed: only for the work of an epic or a spike
   that names it. See [Profiles](#profiles).
5. The checkout's file: `.siesta/config.local.yaml`, never committed.

`lead`, `git.integration_branch`, `git.merge.by` and `autonomy` ignore machine, profile and checkout overrides. Setup stores all approved autonomy values in the
repository, so future defaults cannot change them. Older sparse configurations need their effective
autonomy confirmed through setup before those values are written explicitly.

| Section | Sets |
|---|---|
| `roles` | Harness, model and effort for each role; the effort may differ by activity or by pass of a review |
| `paths` | Where each document, the plan, the checkpoint, the notes and the worktrees live |
| `naming` | Ids, branches, session titles, commit style |
| `git` | The integration branch, signing, who merges and how |
| `autonomy` | What waits for you, what never happens, and your standing approvals |
| `lead` | Optional Project Lead and shared paths for the merge queue |
| `execution` | How many epics run at once, what runs before a pull request, what a merge deploys |
| `review` | The panels for plans and for pull requests: how many reviewers, which perspectives, what blocks, which fixes are re-checked |
| `interview` | Questions in rounds, or one at a time |
| `checkpoints`, `status` | Where the checkpoint is published, whether it opens with a status, when you meet |
| `sessions` | How workers' sessions open |
| `addons` | Connections to other services, such as `sync-github` |

### Measured delegation

[Configure budgets and acceptance](../skills/siesta/references/measurement.md) to track human minutes,
cost per delivery, reviewer overlap and defects. Set cross-model review per profile. Keep future
epics as sketches and reserve independent acceptance scenarios before implementation.

### What a review costs

These settings control how much work goes into each review.

| Key | Sets |
|---|---|
| `review.pull_request.reviewers` | A number, or one for each class of change, such as `{ default: 2, security: 3, docs-only: 1 }` |
| `review.pull_request.recheck`, `review.plan.recheck` | Which fixes an independent re-checker confirms: `all`, `code` (the default), `blocking` or `off`. The review lead checks the remaining fixes in the diff |
| `review.pull_request.mutation_check` | Which re-checked fixes are undone to see their test fail: `all`, `blocking` (the default) or `off` |
| `roles.reviewer.effort`, `roles.rechecker.effort` | One effort, or `{ rounds, closing }`: the rounds at a lower effort, and one closing pass at a higher one before the review ends |
| `roles.pm.effort` | One effort, or `{ default, plan, review }`: coordination at one effort, planning and leading reviews at another |

The default pull-request panel has two reviewers, three for security changes and one for docs-only
changes. Plans retain their five-reviewer panel.

Each round's file records what its reviewers cost and who found each finding. `siesta-retro` counts
them by effort, so the next roadmap is tuned from figures. The wording of a pull request's body
opens no round: the project manager says it right in the merge message.

### Profiles

Not every epic needs the same rigor. A profile is a small file that changes how one epic or spike is
built and reviewed, and each item chooses one in its spec:

```yaml
# .siesta/profiles/light.yaml
review:
  pull_request:
    reviewers: 1
    recheck: blocking
roles:
  reviewer: { effort: high }
execution:
  mutation_check: false
```

```yaml
# in an epic's spec.md frontmatter
profile: light        # absent, null or default: the repository's configuration
```

- A profile sets only the item's own work: `roles.worker`, `roles.spike`, `roles.reviewer`,
  `roles.rechecker`, `review.pull_request`, `execution.before_pr` and `execution.mutation_check`.
  Anything else in it, `autonomy` above all, is ignored and reported.
- A security change is reviewed as if there were no profile: the repository's panel, efforts,
  blocking severities and re-checks. A profile can only give it more reviewers.
- Profiles and each item's choice are read from the integration branch. A pull request that changes
  a profile is reviewed with the profile as it was before.
- The roadmap shows each item's profile, so the plan's review and your acceptance of a phase see it.
  Changing an accepted epic's profile waits for you, like any other change of scope.
- A profile that cannot be read stops the work that needs it; nothing falls back silently.

## Where things live

| What | Default place |
|---|---|
| The product, the architecture, the glossary | `docs/purpose.md`, `docs/architecture.md`, `docs/glossary.md` |
| Decisions and open questions | `docs/decisions.md`, `docs/open-questions.md` |
| Roadmaps | `.siesta/roadmaps/<id>.md` |
| Epics and spikes | `.siesta/epics/<id>/spec.md`, with the worker's `plan.md` beside it |
| Profiles | `.siesta/profiles/<name>.yaml`, beside `.siesta/config.yaml`; their place is fixed |
| The checkpoint | `.siesta/checkpoint.md`, in the main checkout, never committed |
| Briefs, reports, review rounds, statuses, logs and retros | `~/.local/state/siesta/<repo>/notes/`, outside every worktree |
| Workers' worktrees | `~/.local/state/siesta/<repo>/worktrees/` |

An epic or spike keeps its lifecycle status while blocked. Optional metadata looks like this:

```yaml
status: active
blocked:
  since: 2026-11-11
  reason: Waiting for access to the preview environment
type: feat
delivery:
  urls:
    - https://github.com/example/project/pull/27
    - https://github.com/example/project/pull/31
```

Clear `blocked` to `null` when resolved. The worker records each delivery PR before review; GitHub
shows “Delivery PRs” while work is in progress and “Delivered by” once completed on integration.
The optional `type` selects the conventional branch/PR prefix; individual commits describe their
own changes. Omit it or use `null` to infer it. Free commit naming remains available.

The epic slug defaults to its id without a leading `YYYYMMDD-`; an optional `slug` supports custom
IDs. Live epics and spikes cannot share a slug across roadmaps. The launcher also checks actual
branch and worktree destinations, including resources left by historical work.

Phases may use `## Phase — Title` or the older numbered heading. Their order is their document
order, and their identity remains the explicit slug. Closing a phase records, for example,
`completed on 2026-11-11: criteria verified on main at abc123`, using the commit actually verified.
The script does not require closure evidence in older documents. Every phase needs its `**Status:**` line, with
`proposed`, `accepted` or `completed`: a phase without one is a problem, so that a lost line never reopens a completed
phase's milestone.

## GitHub sync and migrations

When upgrading to 0.5.0, existing `delivery.url` and numbered phase headings remain readable.
Legacy `status: blocked` is preserved with a warning: recover its previous lifecycle status and
blocker date from evidence before migrating; ask when unknown. No historical specs are rewritten
automatically. Update the repository's copy of the sync script along with the skills.

When upgrading to 0.5.1, a roadmap whose phases lack the `**Status:**` line must add it before the next
`publish`, which refuses until then. `check` also reports an id carried by two issues or milestones, an issue with
two status or kind labels, and a closed issue whose closing reason differs from its status; resolve them as the
`siesta-sync-github` skill says.

`check --json` separates mirror differences from advisory `warnings` and unmerged `pending`
branch observations. Missing active branches do not by themselves change its exit code. A completed
epic's branch may have been deleted normally. Branch observations never publish unmerged progress.

The repository is the record. GitHub, through the sync add-on, only mirrors it. Sync runs after
merges and epic starts, or on explicit request; mirror drift does not gate pull requests. When
upgrading, remove the old Siesta mirror-check workflow and retire its required-check setting, if
configured, through an approved setup change. Preserve unrelated workflow jobs.

## Permissions

- **What waits for you.** Every kind of action listed in `autonomy.waits_for_human` happens only
  after your own yes, given in the conversation or in the checkpoint. The defaults cover the following actions.

  - decisions
  - accepting a phase
  - changes of scope
  - a merge whose review was not independent
  - infrastructure applies
  - new running costs
  - deletions
  - security changes.

  Agents must check your original answer.
- **What never happens.** Nothing in `autonomy.never` happens, whoever asks. By default, that is
  pushing straight to the integration branch and force-pushing.
- **Standing approvals** cover exactly what their words say, read literally. A decision the project
  manager accepts under one comes to you as a hypothesis. Replacing a decision you accepted always
  needs your yes.
- **`autonomy` is yours.** The agents never change it. A change goes to you as a question, and only
  a `siesta-setup` conversation writes the text you approved.
- **Recovery.** Resuming a worker uses its existing assignment and its actual stage. A repeated
  failure without progress gets one retry, then waits in the checkpoint while independent work
  continues. Test mutations run in disposable copies. Dependencies must merge before their
  dependants start.
- **Merges** validate against the current integration commit and are pinned to the head that was
  reviewed, after every finding is closed and every check passes. A pull request that only records what is already settled, such as your answer to a
  question, needs no review round. Nothing works around a refusal from the host or a guard.
- **Hypotheses.** When information is missing and the choice can be undone, the agent takes a
  hypothesis, says so, and goes on. When the choice cannot be undone, it asks.
