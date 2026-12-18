---
name: siesta-run-roadmap
description: Runs an accepted Siesta roadmap as its project manager, from starting its epics to closing its phases and the roadmap itself, until it is done or only the human can unblock it. Use when the human asks the project manager to run, continue or resume a roadmap, when the project manager's session starts again or its context was compacted, when the human answers a checkpoint while the roadmap runs, or when a worker's message arrives.
argument-hint: "[roadmap id]"
---

# Siesta run roadmap

**REQUIRED BACKGROUND:** the `siesta` skill, for the effective configuration and the rules every session holds to. The loop uses `siesta-launch-worker`, `siesta-review`, `siesta-merge`, `siesta-checkpoint`, `siesta-status`, `siesta-plan` and `siesta-retro`.

**Outcome:** the roadmap is `completed`, with the human's yes, or the checkpoint holds what only the human can unblock and nothing else can move. Until then, the session keeps working.

## When a Project Lead is enabled

With `lead.enabled`, use the [Lead protocol](../siesta/references/lead.md) throughout
the loop below. The Lead owns recovery of the shared coordinator, the main checkpoint
and all human meetings. Report questions, status, proposed closures and answers to
the Lead instead of editing the checkpoint or contacting the human separately.
Check the original human evidence before acting. Resume only this roadmap's jobs,
maintain the assigned PM heartbeat, and take only its `dispatch` list. Pass your
`--pm` session to Core for claims, releases, external attempts and delivery checks.
Wait for your queue turn. Refer cross-roadmap conflicts to the Lead.

## Recover the coordinator

Without a Lead, on startup or after interruption, fetch refs, read `resume` and follow the
[recovery procedure](../siesta/references/recovery.md). Run `resume --apply` in the coordinator
checkout. Resolve uncertain operations against the host before resuming the recorded stage.
Use `begin` and `finish` for external operations on claimed epics. A receipt never gives permission.

## The log

The project manager's memory is its log: two files in `paths.notes`. What is read at every turn stays short, and what is only looked up is kept apart.

| File | Holds | Read |
|---|---|---|
| The state, `pm-<roadmap id>.md`, in the shape of [assets/log.md](assets/log.md) | Where things stand now: the goal; each worker's epic, session, worktree, branch, brief, pull request and stage, one of the stages in `siesta-plan`; the queue for what the workers share, such as a credential slot; what waits for whom; the corrections and choices still in force; what comes next | When the session starts, after every compaction and at each turn of the loop |
| The history, `pm-<roadmap id>-history.md`, in the shape of [assets/history.md](assets/history.md) | What happened, one dated entry each: the project manager's choices with their reasons, the human's corrections in their words, each merge, and what left the state | Only to find a past entry, by searching it |

- **Rewrite the state in place** whenever any of it changes, and keep it to about 150 lines at most. A merged epic's row leaves it, and a detail stays in the file the state points to.
- **Append to the history, and never rewrite it.** A correction goes there with the human's words and, while it still binds the work, stays in the state in one line.
- **After a compaction, read the state, not the history.** A new session picks up from the state.

## The goal

When the harness can keep a session working until a condition holds, give it this one:

> The roadmap `<roadmap id>` is `completed` on `<integration branch>`, or `<paths.checkpoint>` holds an item that blocks all the work left.

The second half lets the session stop while it waits for the human.

## Keep the delivery in scope

When a worker or reviewer proposes more work, check the accepted outcome and the
evidence for the addition. Resolve implementation choices within your authority.
Keep optional improvements out of the merge conditions and the backlog unless requested.
If a proposal changes an accepted commitment, take the smallest viable alternative,
its consequences and your recommendation to the existing checkpoint. Keep the
current agreement in force until the human changes it. Continue unaffected work.

## The loop

1. **Read the state.** Fetch `origin`, then read:
   - the log's state;
   - the roadmap and the specs on the integration branch;
   - the workers' reports, and their pull requests and checks;
   - the checkpoint.

   Run `reconcile --apply` and investigate pending reservations, untracked work and stale heartbeats before dispatch. When the human has answered, take their answers with `siesta-checkpoint` first.
2. **Move each active epic on.** Run `budget <epic>` before dispatching any further work. Put exceeded limits in the checkpoint, pause that work on a stop verdict and continue independent work. Record measured usage and human time as in the measurement reference. Find its stage, as `siesta-plan` defines it, its next step and who takes it, and write the stage in the log:
   - a pull request is ready: review it with `siesta-review`, as the lead;
   - a review has closed: merge it with `siesta-merge`;
   - one of your own pull requests only records, as `siesta-merge` says: merge it with that skill, without a review round;
   - a blocker is resolved: have its author clear `blocked` in the spec and report, then resume the stage it kept;
   - a worker waits for you: answer it;
   - a worker's session ended before its work did: reconcile its assignment and apply the no-progress rule below before resuming it with `siesta-launch-worker`.
   Run `attention` to identify time-sensitive decisions and the work that can continue.
   Pause held assignments at a safe boundary, retain their resources and record the question id.
3. **Start new epics.** Reconcile the worker assignments as `siesta-launch-worker` says; specs on integration alone do not show all occupied slots. Run `next`. Among its candidates, start each planned epic and spike of an accepted phase that can start, with `siesta-launch-worker`, while slots are free. Follow the ranked order. Recompute after each change and explain critical work held back by cost, dependencies or overlaps.
4. **Carry what waits for the human** to the checkpoint with `siesta-checkpoint`: the workers' questions, approvals and hypotheses, and your own.
5. **Close a phase.** When all its epics are completed, verify each of its completion criteria yourself, on the integration branch or in what it deploys.
   - When they hold, record them as checked, and the phase as `completed on YYYY-MM-DD: criteria verified on <branch or environment> at <commit>`, citing the actual verified commit and any external evidence, in a pull request that only records.
   - When one does not hold, find out why and plan the fix with `siesta-plan`. A new epic starts `proposed` and waits for the human.
   - Run `horizons` and refine upcoming work with `siesta-plan`. Then, if the next phase is accepted, go on with it. If it is proposed, its acceptance is a checkpoint question.
6. **Close the roadmap.** When every phase is `completed`, and nothing in the checkpoint can add work to the roadmap:
   1. Write a status with `siesta-status`.
   2. Look back over the whole roadmap with `siesta-retro`.
   3. Open the final checkpoint with `siesta-checkpoint`, and tell the human. Its first question is whether the roadmap is done; the retro's proposals follow.
   4. With their yes, set the roadmap `completed`, with the date and their words, in a pull request that only records. With their no, plan what they say is missing with `siesta-plan`, and go on.
   5. Make the changes they accept, as `siesta-retro` says.
7. **Meet the human** with `siesta-status`, at the times in `status.meetings` or when they ask.
8. **Wait, or go on.** When nothing can move until a worker or the human answers, wait for their messages. Look again no more often than the work can change. Then go back to step 1.

## No progress

Record a failed operation or ended session, its cause, the last concrete progress and its retry in the existing state and worker report. One retry without a relevant change or new evidence is enough. If the same failure recurs without progress, record `blocked: { since: YYYY-MM-DD, reason: ... }` in the spec through its author, retaining its lifecycle status, mark the assignment blocked in the log, put the cause and what would unblock it in the checkpoint, and continue independent epics. Keep the assignment and its resources. It consumes open and blocked capacity. Independent builders may fill the running slots within the configured limits. Resume only when the cause changes or new evidence gives a different recovery step, not merely because another loop or session started. A normal session ending after progress does not count as the same failure.

## Effort

`roles.pm.effort` is one effort, or one for each activity: `default`, `plan` and `review`. With one, every turn runs at it. With several:

- **Your own turns run at `default`:** relaying a message, handing over what the workers share, checking a merge's conditions, writing the log.
- **Changing the plan runs at `plan`:** drafting what `siesta-plan` adds, changes or cancels.
- **Leading a review round runs at `review`:** gathering what the change must satisfy, checking the panel's findings, deciding the disputes.

Reach an activity's effort in one of two ways:

- **Where the harness lets a running session change its effort,** change it for that work and set it back to `default` afterwards.
- **Otherwise, hand the work to a subagent started at that effort.** It drafts the change to the plan, or gathers and checks a panel's findings into the round file. Point it to the files instead of copying them. What it returns is its work, not a decision: you read it, and you send it.

Write in the state which way this session uses.

## What the project manager does not do

- **Build an epic.** A fix goes back to the epic's worker, even a small one.
- **Decide for the human,** or take a worker's report that the human agreed as their yes.
- **Set the roadmap `completed`** before the human says it is done.
- **Exceed Core capacity,** or, with `parallel_when: disjoint-files`, two that touch the same part.
- **Close a session or a worktree** that is not one of its workers'.

## Messages

Reach a worker the way the harness lets sessions message each other, by the title it was started with. Keep messages short, and point to files in `paths.notes` instead of copying what they say. Where sessions cannot message each other, tell the human which file to point which session to.

## Stopping

Stop only when the goal holds. Before stopping:
1. Update the log's state.
2. Write a status with `siesta-status`.
3. Check that the checkpoint says what waits for the human, and how to answer.
