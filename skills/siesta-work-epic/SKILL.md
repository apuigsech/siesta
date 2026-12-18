---
name: siesta-work-epic
description: Carries out one Siesta epic or spike as its worker, from its brief to a pull request with every acceptance criterion verified, and through its review rounds. Use when a brief names this session as the worker of an epic or a spike, when such a worker resumes in a new session, or when its pull request receives a review round.
user-invocable: false
---

# Siesta work epic

**REQUIRED BACKGROUND:** the `siesta` skill, for the effective configuration and the rules every session holds to. Read it with the profile your spec names, which the brief also names: it may change `execution.before_pr` and `execution.mutation_check`. `siesta-decide` records decisions, and `siesta-review` says how an author answers a round.

**Outcome:** the epic's pull request is open against the integration branch, with each acceptance criterion verified and its evidence in the report. Nothing that waits for the human was done without their yes, and the project manager knows where the work stands.

## Start, or start again

1. Read the brief, the repository's agent instructions, the spec and, when there is one, the plan beside it. When you start again, read your report first: it is where you left off.
2. Check the epic identity, worktree and branch against the brief and report. A new assignment has its spec `active`. On resumption, inspect the separate `blocked` field and do only work independent of it; migrate legacy `status: blocked` with evidence as `siesta-plan` says. Find the epic's stage, as `siesta-plan` defines it, from the project manager's log and the review files; `completed` on this branch may mean its final pull request is still at `fixing round <n>`. Resume that stage, without resetting its status. If the final pull request is already merged, report that and stop. If the identity or stage cannot be reconciled, stop and tell the project manager.
3. Prepare the worktree as the repository's instructions say, such as installing its dependencies.

When the launcher uses Core heartbeats, renew the assigned epic through `heartbeat <id>` every minute while live. Never send a heartbeat on behalf of another worker.

## Plan

Write `plan.md` beside the spec, or check the one there against the repository and rewrite it: the steps, and how each acceptance criterion will be verified. With `status.progress` set to `tasks` or `mixed`, the steps are checkboxes, checked as each is done. The plan is yours. The spec's scope and acceptance criteria are the plan's: changing them is a scope change, which you propose to the project manager.

Use the existing path when it can meet the criteria. Before adding an abstraction, option,
service or manual step, identify the caller or failure that needs it now, or the cost of
waiting. If an accepted requirement drives disproportionate work, show the project manager
the simpler alternative and what would change. Continue independent work within scope.

## Build

- Write the tests first where the epic has behavior. Check the result the caller observes, including recovery where it matters. A call to a helper alone does not establish that result.
- Remove what the change supersedes once you have checked its consumers and compatibility obligations. Dispute requests for unnecessary additions with evidence under `siesta-review`.
- Commit as `naming.commits` says. Sign as `git.signed_commits` says, every commit before it is pushed.
- Never rewrite commits that are already pushed. Before final validation for a merge, fetch and merge in the current integration branch when it has moved; a routine push does not require that update. Record the validated head and integration commit with the checks in the report.
- Check a criterion in the spec only once it is verified, and write its evidence in the report at the same time.
- Leave the spec's `profile` and the files in `.siesta/profiles/` as they are: a change to them on your branch would not apply to your own review. When the work turns out to touch what its profile does not suit, such as permissions or customer data under a profile that lowers the review, tell the project manager: changing it is a scope change.
- A lasting choice about how the product or the system will be is a decision. Record it with `siesta-decide` as Proposed, with the next free number across the integration branch and every open branch.
- A missing fact whose choice can be undone: take the hypothesis, write it in the report and go on. When the choice cannot be undone, ask the project manager and meanwhile build what does not depend on it.
- Work the epic needs that is outside its scope, or a fault in another epic's work: tell the project manager instead of building it here.

## What waits, and what never happens

An action of a kind in `autonomy.waits_for_human` goes to the project manager, with exactly what would be done, and you work on what does not depend on it. A standing approval covers exactly what its `allows` says. Nothing in `autonomy.never` happens. Never touch another session's worktree, branch, processes or resources.

## The pull request

1. **In an epic, with `execution.mutation_check` on, check that the tests catch faults.** Once they all pass, use a disposable copy of the exact candidate tree, including any uncommitted work, outside every working tree. Never mutate the delivery worktree. In the copy, break the code the epic changed on purpose, one small change at a time: a condition reversed, a rule a criterion or a decision sets broken, a line removed. Each change is a mutation. Run the tests, then restore the copy before the next mutation. If interrupted, discard the copy and start from the candidate again; never carry mutations back to the delivery branch. One mutation for each rule or branch that matters is enough. Run them through one script that keeps each run's output in a file and prints one line for each mutation, caught or survived, and read a run's output only to explain a survivor: the tests' output stays out of your context. A mutation the tests still pass survived:
   - add the test that catches it;
   - or remove the code, when it made no difference;
   - or say in the report why it stays.
2. Run every command in `execution.before_pr`. Correct a diagnosed failure and rerun the affected checks. For the same unexplained or external failure, allow one retry; if it recurs without a relevant change or new evidence, record the failure, retry and last progress in the report, set the spec's `blocked` field with date and reason without changing its lifecycle status, tell the project manager, and work only on independent steps. Do not open the pull request as ready until all commands pass; then reach the moment `before-pr`.
3. Clear a resolved `blocked` field; an unresolved blocker prevents completion. Set the spec to `completed` only in the epic's last pull request, and only when every acceptance criterion is checked and verified. Otherwise it stays `active`.
4. Open the pull request against the integration branch with the host's own tool, such as `gh` on GitHub:
   - titled as `naming.commits` says, using the optional epic `type` for a conventional title, with `naming.pr_reference` when it is set;
   - its body says what it brings, each criterion with its evidence, the mutations that survived, the hypotheses and the decisions it proposes.
5. Once the host gives the PR its URL, append it to the spec's `delivery.urls` (preserving older links), commit and push that record before asking for review. A draft PR may be opened earlier to obtain its URL. Never invent the URL or add it after review without revalidating the new head. Never merge it.
6. When the epic is large, propose a split into several pull requests to the project manager first, each one reviewable on its own.
7. Tell the project manager.

## Review rounds

Answer each round as the author in `siesta-review`, then tell the project manager. The project manager decides when the review ends, and merges.

## A spike

A spike's work is its verdict. Do what its "Try" says and measure what its "Decides" names. Record the verdict with `siesta-decide` as a Proposed decision, with its evidence: the data, how it was measured and where it is kept. When the result does not come, its "Otherwise" becomes the proposed decision. The spike's pull request carries the decision and sets the spike to `completed`. Accepting the decision waits for the human.

## The report and the messages

Keep `paths.notes/report-<epic id>.md` current, in the shape of [assets/report.md](assets/report.md). It is what the project manager reads, and what a new session starts from. Write it in `project.language.docs`, and its questions for the human in `project.language.human`, in the question reference's shape.

Message the project manager as the brief says, briefly and pointing to the report:
- when the pull request opens;
- when a round is answered;
- when something waits for the human;
- when you are blocked.

## When it is merged

The project manager removes the worktree after the epic's last merge. Stop when it tells you to.
