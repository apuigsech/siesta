# Measuring delegated work

## Optional limits

```yaml
budget:
  roadmap: { max_cost_usd: 1000 }
  epic: { max_cost_usd: 50, max_duration_hours: 6 }
  review: { max_cost_ratio: 0.35 }
  on_exceeded: checkpoint
review:
  pull_request:
    cross_model: true
```

These are examples. Limits default to null. The PM calls `record` for each measured unit,
`budget <id>` before dispatch or review and `costs` at checkpoints. Include worker, PM,
evaluation and re-check charges exactly once. Attribute shared work once to a named epic.
A cap is reached at its configured value. The review ratio is review dollars divided by
the epic's measured dollars and trips above the limit. Duration is wall time since claim,
including waits. A checkpoint stop holds affected launches and merge preflight. `warn`
keeps work moving. Escalate increases through reviewed configuration. Limits work at decision
boundaries. They cannot interrupt an in-flight call or measure unreported provider charges.

Record one JSON object per command with `record <file>` or `record -`. Generate an id once
per event. Retry with exactly the same payload. A different payload under that id fails.
Record an unknown cost as null. Under a spend cap that requires reconciliation. Use `reconcile-cost <file>` with `{"id":"call-id","usd":1.25,"source":"receipt-id"}` to resolve a null cost from provider evidence. A measured value cannot be overwritten. Supply zero
only for a known free event. Use one stable reviewer key per role, perspective and model.
Use the same PR-scoped finding id for each reviewer who independently found the same confirmed issue.

```json
{"id":"run-42-a","epic":"cart","role":"review","reviewer":"security/model-a","findings":["42/F-1"],"usd":0.47}
```

```json
{"id":"session-87","epic":"cart","role":"worker","usd":1.8,"buildMinutes":60,"reworkMinutes":10,"autonomousMinutes":45}
```

```json
{"id":"meeting-22","epic":"cart","role":"pm","usd":0,"attentionMinutes":8,"decisions":2,"avoidableEscalations":1,"escapedDefects":0}
```

Use additive deltas. Build minutes include rework. Autonomous minutes are agent time and may
overlap. Count a meeting's minutes only once. `costs` reports recorded totals, measured coverage,
per-delivery figures and distinct reviewer findings. Missing figures remain null. Coverage counts
delivered epics with events, without claiming their metering is exhaustive. Delivery rates include
completed items only. Verify provider totals before comparing projects.

## Acceptance

`horizons` classifies the first unfinished phase as current, the second as next and the rest
as later. `detail: sketch` is restricted to proposed work. `detail: full` is the default.
Set `scenarios: [refund]` in the accepted spec to require a separate evaluation. The evaluator
exercises the preview and submits a document to `evaluate <file>` with this shape:

```json
{
  "epic": "cart", "head": "<full SHA>", "workerSession": "worker-21",
  "evaluation": {
    "head": "<same SHA>", "session": "evaluator-24", "target": "preview-42",
    "results": [{"id":"refund","passed":true,"observed":"One credit after two retries","evidence":"trace-21"}]
  }
}
```

The CLI validates the report. The evaluator performs the test. Include these same fields in
`verify-merge` and verify the evidence against the actual preview. If cross-model review is
enabled, also include `authorFamily` and `reviewerFamilies` with the normalized model families
observed by the coordinator. Report unknown identities to the human. Never infer independence
from a different session title alone.
