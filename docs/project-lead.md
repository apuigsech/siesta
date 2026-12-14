# One checkpoint for several roadmaps

Start with a single project manager (PM) for one roadmap. Add a Project Lead
when decisions, worker slots or changes to shared files affect several roadmaps
in the same repository.

![One inbox choice flows through the Project Lead to the website and messaging managers.](images/project-lead.svg)

## How the work fits together

Take the [contact form](contact-form.md). The **Website** roadmap covers the
form and validation. The **Messaging** roadmap handles delivery and confirmation.
Both use a shared interface for a new message.

| When this happens | Who acts |
| --- | --- |
| Both teams need the destination inbox | The Lead asks once and sends your verified answer to both PMs. |
| Two worker slots are available | Each PM can claim one eligible task. If one roadmap is blocked, the other can use both. |
| Delivery depends on a change to the form | The Lead flags the dependency. The receiving PM waits for the required epic to land. |
| Two PRs change shared contracts | The Lead orders them. The second PM refreshes its branch and verifies the new base. |
| The Messaging PM stops responding | The Lead checks the session and its log. A confirmed replacement picks up the existing work. |

## Enable it

With Siesta 0.15.0 or later, ask your agent to propose the change.

> Use a Project Lead for the Website and Messaging roadmaps in this repository.
> Keep my existing merge approvals. Treat the contracts directory and package.json
> as shared. Show me the configuration change before writing it.

The change in `.siesta/config.yaml` should look like this if those are your actual paths.

```yaml
lead:
  enabled: true
  shared_paths: [contracts, package.json]
```

Keep the existing `autonomy` section. Review and land the configuration first.
Each PM uses the same coordinator checkout. Existing execution limits apply across
the project. The Lead and PMs are separate agent sessions, so account for their
cost when deciding how many roadmaps to run.

## Run the project

> Coordinate the accepted roadmaps as Project Lead. Reconnect any existing PMs
> before starting new ones. Give me one checkpoint with what shipped, what is
> blocked and the decisions you need from me before tomorrow.

The Lead will use the session launcher available in your environment. If it
cannot open sessions, it provides the commands for you. The CLI records and
checks the assignments. Keep the sessions running while you are away.

A checkpoint might read like this.

> **Website** · Form review in progress. Keyboard tests passed.
>
> **Messaging** · The delivery worker is ready to connect the test inbox.
>
> **Q-1** · Should test messages go to Support or Sales? I recommend Support
> because this is the general contact page. Both teams will use your answer.

## Inspect the handoff

From the project's main checkout, set the path to your installed copy of Siesta.

```sh
SIESTA=/path/to/siesta/skills/siesta/scripts/siesta.mjs
node "$SIESTA" lead
node "$SIESTA" resume
```

The first command gives a read-only overview of the managers, assignments,
cross-roadmap dependencies, merge order and decisions. The second adds recovery
details. Both read local refs, so fetch first. A stale heartbeat means the Lead
should check the session before taking action.

[PM registration, recovery and merge queue reference](../skills/siesta/references/lead.md) ·
[Separate repositories and workspaces](../skills/siesta/references/coordination.md#roadmaps-in-several-repositories) ·
[Back to Siesta](../README.md)
