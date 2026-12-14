# Install Siesta

Each harness has a thin manifest at the repository's root that points to the same `skills/`
folder.

| Harness | Install |
|---|---|
| Claude Code | `claude plugin marketplace add apuigsech/siesta`, then `claude plugin install siesta@siesta` |
| Codex | `codex plugin marketplace add apuigsech/siesta`, then `codex plugin add siesta@siesta` |
| Pi | `pi install git:github.com/apuigsech/siesta` |
| OpenCode and others | Clone the repository and link each folder of `skills/` into `~/.agents/skills/` |

## Requirements

- **Git** and a code host with pull requests. Sign in with `gh` for GitHub.
- **A way to open sessions.** Use the agent's built-in launcher, configure your own command or run the commands the project manager gives you.
- **Node 20 or later,** for Core, GitHub sync and status.

You rarely call a skill by name. Say what you want, and the harness loads the skill whose
description matches. Here are the shortcuts for each agent.

- In Claude Code, enter `/siesta:siesta-setup`.
- In Codex, type `$` and select the skill.
- In Pi, enter `/skill:siesta-setup`.

Claude Code keeps `siesta-launch-worker` and `siesta-work-epic` out of its `/` menu, since only the
agents use them. Codex and Pi have no way to hide a single skill. The agents can load every skill
on their own: the skills load each other, and a worker starts from a brief that names its skill.

## Claude status panel

The Claude plugin includes a native **Pulse** pane. Open it with `/siesta-panel`, or
`/siesta-panel <roadmap-id>` to select a roadmap. It shows delivered epics, questions and hypotheses
in the checkpoint, active work with its stage and blockers, phase criteria, and the epics in
review. Expand an item to read it; expand Details for ready work and source paths.

It refreshes once a minute while open and on demand, without a model turn. Refresh reads local Git
refs, worker files and Siesta's configured paths. It does not fetch, write a report, answer questions
or launch work. The timestamp and integration commit identify the snapshot. Missing inputs and
ambiguous worker branches are reported instead of guessed. The full `siesta-status` skill still
fetches, investigates inconsistencies and writes its report.

Requires a Claude Code build with mods and `node` on its process PATH. Verified with Claude Code
2.1.322. Desktop draws native bars and the terminal uses text bars.
See [the adapter guide](../adapters/claude/README.md) for local loading and data conventions.

[Try the contact form walkthrough](contact-form.md) · [Back to Siesta](../README.md)
