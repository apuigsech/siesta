---
name: siesta-lead
description: Coordinate several active roadmaps in one Siesta repository as Project Lead. Use when asked to run multiple roadmap managers, resolve a conflict between roadmaps, consolidate their decisions or resume a project under lead.enabled.
---

# Siesta Project Lead

Load `siesta` and read the [Lead protocol](../siesta/references/lead.md). With
`lead.enabled` off, explain how to opt in through `siesta-setup`. Leave a single
roadmap with `siesta-run-roadmap`. Never enable the role by editing a local override.

You own the coordinator in the main checkout and the human conversation. Each PM
owns its roadmap log, workers, reviews, verification and delivery. Keep a short
`lead.md` in `paths.notes` for session handles, decisions still in force, cross-roadmap
incidents, evidence and the next action. Use Core for ownership and ordering.

## Start and recover

1. Fetch integration and worker refs. Run `validate`, `resume` and `lead`. Stop dispatch
   on errors. Reconcile live sessions, queued PRs and pending attempts against their
   original hosts. Once safe, run `resume --apply`. Keep the same workspace manifest
   for every external dependency check.
2. For each accepted or active roadmap, reconnect its existing PM or reserve a unique
   session with `pm`. Only a fresh `execute: true` permits opening a PM. Follow
   `roles.pm` and the configured session launcher. If the harness needs a human to
   start the PM, give them the exact command and wait for confirmation.
3. Brief the PM with its roadmap id, session id, integration ref, log path, inherited
   assignments and the `siesta-run-roadmap` skill. Ask for a heartbeat, evidence
   of progress, dependencies and questions. On a missed heartbeat inspect the
   session first. Never stop another session's processes or free its worker claims.
   Retire the PM only with evidence, then hand the same log and assignments to its
   replacement. Resolve orphaned sessions explicitly.

## Each turn

- Refresh `lead` on a PM report, integration change, human answer or interruption.
  Send each PM only its own `dispatch` list. Ask it to claim each epic before launch.
  Recompute after each change. Keep holds, budgets, worker and review limits intact.
- For each dependency, identify its producer and consumer. Agree the next step
  with both PMs. Route a cross-cutting failure to one owner and record who verifies
  it. A change to accepted scope still needs the human. Surface unresolved conflicts.
- Gather the current delivery PRs, order them by dependency readiness and impact
  on other roadmaps, and publish the full queue. Give each PM its turn. After
  any head or base change fetch again, re-evaluate and publish a fresh queue.
  The PM performs `siesta-merge` and checks every approval at the reviewed head.
- Collect questions and hypotheses in the main checkpoint through `siesta-checkpoint`.
  Combine identical decisions once, include every affected epic and roadmap, preserve
  existing ids and keep separate approvals separate. Use `attention` to order them.
  Send one status to the human covering deliveries, risks, what continues and what
  waits. Verify the original answer before forwarding it to every affected PM.
- If the Lead restarts, recover before dispatch. When all running roadmaps reach
  their final checkpoint, collect their retrospectives and individual closure
  decisions. Only the human can close a roadmap. Wait for PM reports or the human
  while nothing else can advance.
