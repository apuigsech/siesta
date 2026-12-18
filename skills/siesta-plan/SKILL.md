---
name: siesta-plan
description: Writes or changes a roadmap, with its phases, epics and spikes, from the documents that define the product, the architecture and its features. Use when the human asks for a roadmap or a plan, when a phase's epics are to be accepted, or when a decision, a spike's verdict or a change of scope means epics must be added, changed or cancelled.
argument-hint: "[the roadmap to write or change]"
---

# Siesta plan

**REQUIRED BACKGROUND:** the `siesta` skill for the effective configuration, the `siesta-interview` skill for asking the human, and the `siesta-decide` skill for decisions and open questions.

**Outcome:** a roadmap whose phases each have an outcome and completion criteria, and whose epics each have a file of their own with a status, acceptance criteria someone can check, and what they wait for. Nothing in it starts work.

## Files

| What | Where | Template |
|---|---|---|
| A roadmap | `paths.roadmaps/{id}.md`, its id from `naming.roadmap_id` | [assets/roadmap.md](assets/roadmap.md) |
| An epic | `paths.epics/{id}/spec.md`, its id from `naming.epic_id` | [assets/epic.md](assets/epic.md) |
| A spike | The same, with `kind: spike` | [assets/spike.md](assets/spike.md) |

Create the file when you propose an epic or spike. Later phases can describe outcomes without proposing individual items yet. The roadmap lists the items. The worker plans how to build each epic beside its spec.

## Statuses

Write statuses with these words, in the epic's frontmatter and in the roadmap's tables. The spec holds an epic's status. The roadmap's table catches up when the plan itself changes and when a phase closes, so that epics running at once never edit the same file; until then, the spec's status is the one that counts.

| Status | Means | Who sets it |
|---|---|---|
| `proposed` | Written, not accepted | The planner |
| `planned` | Its phase was accepted | The planner, after the human's yes |
| `active` | A worker is on it | The project manager |
| `completed` | Its acceptance criteria are verified, in its last pull request | Its worker |
| `cancelled` | Dropped; the spec says why, and it stays | The planner, after the human's yes |

Blocking is separate from lifecycle status: `blocked: null`, or `blocked: { since: YYYY-MM-DD, reason: "what prevents progress and what unblocks it" }`. Keep the status (`planned`, `active`, etc.) while blocked; preserve `since` until that blocker is resolved. Clear the field when it is resolved, and before completion or cancellation. Whoever finds the blocker records it in the spec and report; for an unstarted epic, the PM records it through a plan PR. Do not duplicate ordinary `depends_on` or `waits_for` entries as manual blockers. A worker with a blocker works only on independent steps and does not merge its delivery until the blocker is cleared.

An `active` epic or spike is also at one stage, which says who has the work now. Stages are not statuses: the spec does not hold them, and the project manager's log does, in its Workers table, as the first words of the Stage cell, optionally followed by ` — ` and a detail. Each stage leaves a file behind, so that a reader can tell it without the log. The review files are those of `siesta-review`, in `paths.notes`.

| Stage | Means | What marks it |
|---|---|---|
| `building` | The worker builds; no pull request yet | No pull request in the log or in `delivery.urls` |
| `review round <n>` | The panel reviews round n | A pull request, and no `review-<target>-r<n>.md` yet |
| `fixing round <n>` | The author answers round n | `review-<target>-r<n>.md` with changes requested, and no `-response.md` |
| `re-check round <n>` | The fixes of round n are checked | `review-<target>-r<n>-response.md`, and no `-recheck.md` |
| `ready to merge` | The review is closed | The last round has nothing left open, or its re-check holds every fix and finds nothing new |
| `waits for the human` | A merge or a decision waits for the human | The log, with the checkpoint's id as its detail, such as `waits for the human — Q-12` |
| `paused` | The human paused it; nobody works on it until they resume it | The log alone, with the reason as its detail, such as `paused — waits for the pricing launch`. Not `blocked`, and the spec does not change |

A re-check that finds something new leads to `review round <n+1>`. A checkpoint id alone, without `waits for the human`, names no stage. A blocker is not a stage: the epic keeps its stage while `blocked` is set, and resumes it once cleared. A merged epic is `completed` on the integration branch and has no stage.

Legacy `status: blocked` remains readable by the sync add-on. Before resuming, recover the prior status from history or the assignment, and move the blocker to the field. If the prior status or date is unknown, ask instead of inventing it. Do not automatically migrate historical specs.

Optional epic and spike fields:
- `delivery.urls`: the pull-request URLs contributing to the delivery, in order. An older `delivery.url` is also read; when editing it, carry its value into the list without losing any links. The worker records each URL before review. Only completed epics on integration are described as delivered.
- `type`: a lowercase Conventional Commits type such as `feat`, `fix`, `test` or `docs`; absent or null means infer it from the work. With `naming.commits: conventional`, use it for the branch's `{type}` and the delivery PR title. Individual commits describe their own changes. With `free`, it does not constrain titles or messages.
- `profile`: the name of a profile in `.siesta/profiles/`, which sets how rigorously the item's work is done and checked, as [the configuration reference](../siesta/references/config.md#profiles) says; absent, `null` or `default` means the repository's configuration. Choose it from what the item touches: a profile that lowers the review suits work that cannot hurt permissions, data or money, and a sensitive item keeps the repository's or takes a stricter one.
- `slug`: optional for custom IDs; otherwise use the id with a leading `YYYYMMDD-` removed. It is lowercase words joined by hyphens. Epics and spikes not yet completed or cancelled must have distinct slugs across roadmaps, since their worktrees use that name. Before launch, also check actual branch and worktree destinations against existing assignments and resources; never overwrite or reuse another epic's resources. Historical slugs can be reused once their resources are gone.

A phase is `proposed` until the human accepts it, then `accepted` with the date and their words, and `completed` when its completion criteria hold. A roadmap is `proposed` until its first phase is accepted, then `active`, and `completed` when every phase is completed and the human says it is done, with the date and their words.

## 1. Start from what exists

Read the product, the architecture, the features and their designs, the decisions, the open questions, and any roadmap and epics already in place. With a roadmap in place, this is a change to it, not a new one. Find the facts the plan depends on in the repository itself, such as whether its checks can pass today: the first epic often has to make them pass.

## 2. Draft

- **Phases** deliver something the human can see working. Each has an outcome and completion criteria anyone can check. Each has a slug, lowercase words joined by hyphens and unique in its roadmap, that epics and spikes name in their `phase`. Write `## Phase — <title>`; the older numbered form remains valid. Document order orders the phases. Keep existing headings and links unless asked to change them; renumbering or retitling a phase never changes its slug.
- **Epics** are one worker's work, reviewed in one pull request or a few, and as independent as their dependencies allow. Their acceptance criteria are checkboxes someone can verify. Carry each settled requirement exactly as its source says it, and name the source: a decision's id, the feature, the architecture.
- Where evidence permits, record total effort as `estimate_minutes` and total cost as `estimate_usd`.
  Leave unknown estimates null. Revisit them when dependencies change. Use `plan` from
  Core to check the critical path and the effect on capacity before accepting the phase.
- `external` names dependencies in other configured repositories, as `alias/epic-id`. Check cycles with `workspace` before acceptance.
- `touches` names the parts of the architecture an epic changes, so that epics that touch different parts can run at the same time.
- `feature` names the feature document an epic builds, by the name in `paths.feature`; `null` when it builds none.
- **A spike** settles an uncertainty that could change the work being decided now. State the question, the smallest useful experiment, the result that decides it and a fallback to propose if the result does not come.
- **A point only the human can settle** is an open question, listed by its id in the epic's `waits_for`. Write the epic with the open question's proposal, and say in the epic that the answer may change it. `waits_for` holds only open questions' ids; anything else the epic needs from the human goes in its spec's last section.
- Everything the epic waits for from the human, by the kinds in `autonomy.waits_for_human`, goes in its spec, so the project manager knows before starting it.
- **A profile** goes in an item's spec when the repository has profiles and the item should not run with the repository's configuration. Show it beside the item in the roadmap's table, and check that its file exists.

## Progressive planning

Run `horizons` on the existing record. Specify the current phase in full. For each proposed
dependency or criterion, check what the phase could not deliver safely without it. Preserve
settled requirements. Keep speculative prerequisites out of proposals, including indirect
ones through shared milestones. An export for one format need not wait for a plug-in system.

Sketch next-phase epics with `detail: sketch` while still proposed. Leave later outcomes
and hypotheses at phase level. An exclusion needs no follow-up epic. Where useful, say
what evidence would justify revisiting it. Never downgrade an already accepted item.
When a phase closes, revisit earlier assumptions and refine the next phase using delivery evidence.
Re-run the panel and obtain acceptance before starting refined work. Resolve every sketch in the
phase before acceptance. For held-out acceptance, agree on stable scenario ids before implementation
and keep the independent fixtures with the evaluator. Changes after acceptance require scope approval.

## 3. Ask

When the human is in the conversation, ask what the plan needs with `siesta-interview`. When they are not, put the questions in the checkpoint with `siesta-checkpoint`, record each new open question, and leave the epics that depend on them `proposed`. Never answer a question for them.

## 4. Review and accept

Have the plan reviewed with the `siesta-review` skill and the panel in `review.plan`. Where that skill is not available, say that the review is pending. Then put each phase to the human, naming each item that takes a profile and which. With their yes, mark the phase accepted, with the date and their words, and its epics `planned`.

## 5. Change the plan

- A new epic or spike starts `proposed`, and its phase takes it in only with the human's yes.
- Changing an accepted epic's scope, its acceptance criteria or its profile, or cancelling it, is `scope-change`: it waits for the human.
- A cancelled epic keeps its file, with why.
- When a decision answers an open question, update the epics that waited for it.

## After the merge

The plan reaches GitHub, or any other tracker, only from the integration branch: once the plan's pull request merges, the `merged` moment runs.

## Report

Say what you wrote or changed, how many phases, epics and spikes, what waits for the human and where their questions are, and whether the review has run. Commit nothing.
