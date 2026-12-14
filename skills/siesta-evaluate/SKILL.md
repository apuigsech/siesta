---
name: siesta-evaluate
description: Independently exercises the delivered product against held-out acceptance scenarios. Use before merging an epic that names scenarios or to evaluate a deployed phase.
---

# Independent acceptance

Load `siesta` and its [measurement reference](../siesta/references/measurement.md).
The PM starts a fresh session using `roles.evaluator`. The author and reviewer cannot evaluate their own work.
Give it the original user outcome, the approved scenario ids, the subject's immutable build identity
and a test target. Keep the held-out examples with the evaluator, outside the worker's worktree.
Use the human-approved scenario source. Never invent missing fixtures, credentials or outcomes.

1. Verify the target is serving the candidate commit. Stop on a mismatch. Use a disposable test
   tenant and synthetic data. Respect the same cost and action permissions as every other role.
2. Run each scenario through the product's public interface, including negative paths. Compare the
   actual outcome with the original expectation. Record the observed result and a redacted evidence
   reference for each id. Leave code and criteria untouched.
3. Give the PM the evaluation record. The PM runs `evaluate` and includes the same evidence in
   `verify-merge`. A missing, failed, stale or self-evaluated result blocks the delivery. Provide the
   failure to the worker and repeat on the new build. When a preview cannot be provisioned, ask
   for a decision. A phase evaluation uses its deployed integration commit and the phase criteria.
