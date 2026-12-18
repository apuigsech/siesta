# Siesta

## Run dozens of agent sessions without losing control.

Siesta turns a coding agent into a project manager. It follows your roadmap, assigns work to other agents and coordinates reviews. A **checkpoint** shows what shipped, what's next and which decisions need you.

Running several roadmaps? An optional **Project Lead** coordinates their managers and brings you one checkpoint.

*You nap. They ship.*

[Get started](#get-started) · [See an example](#one-decision-in-a-website-launch) · [Project Lead](#one-conversation-for-several-roadmaps) · [Guides](#guides)

![Example of a website project. Eight build sessions, twelve review sessions and four rechecks feed into one checkpoint with one open decision.](docs/images/sessions.svg)

## One decision in a website launch

Imagine you're launching a website. Over the past few days, your agents have worked through 24 sessions. At your next checkpoint, there's just one question left.

You approved the fields for the **contact form**, but who should receive the messages?

![A contact form splits into three tasks. Building the form and validating email addresses can start in parallel. Routing messages waits for your choice of inbox.](docs/images/contact-form.svg)

While you were away, one agent started building the form and another added email validation. Only the task of connecting the inbox had to wait.

> **Siesta** · Should contact form messages go to Sales or Support?
>
> **You** · Send them to Support.

Siesta records your choice and an agent can now connect the form to the Support inbox.

With one inbox, the agent can use the site's existing mail sender. A routing rules editor
can wait until someone needs to manage several destinations. A retry that sends the same
message twice is already possible, so the reviewer checks how the form handles it.

Siesta asks whoever proposes more work to explain the current need, the risk it addresses
or the cost of waiting. Approved requirements and safeguards still apply.

[Walk through the contact form example](docs/contact-form.md)

## One conversation for several roadmaps

Suppose one team builds the website and another handles incoming messages. Both need the same inbox decision. Each project manager (PM) runs a roadmap. The Lead asks you once, shares your answer with both PMs and orders changes to shared files.

![The Project Lead connects your checkpoint to a website PM and a messaging PM. Each PM coordinates its own workers and reviewers.](docs/images/project-lead.svg)

The Lead shares worker slots across roadmaps and helps recover interrupted PM sessions. Your approval rules still apply. [See how to enable it](docs/project-lead.md).

## Get started

Siesta is a set of skills for coding agents. Pick the agent you already use. Run the commands for that agent in your terminal.

**Claude Code**

```sh
claude plugin marketplace add apuigsech/siesta
claude plugin install siesta@siesta
```

**Codex**

```sh
codex plugin marketplace add apuigsech/siesta
codex plugin add siesta@siesta
```

**Pi**

```sh
pi install git:github.com/apuigsech/siesta
```

**Other agents**

For a tool that reads `~/.agents/skills/`, clone this repository and link the individual folders under `skills/` into that directory. Check that the agent lists `siesta-setup`. [Full installation guide](docs/install.md).

Open a new agent session in your Git repository. The coordinator needs Node.js 20 or later. To work with GitHub pull requests, sign in with `gh`. Your agent can open worker sessions if its environment supports that, or give you the commands to start them.

### Try one small feature

Start with a change you can review in a single sitting. Paste this into your agent.

> Set up Siesta in this repository. Keep merges under my control. Show me the proposed configuration before writing it. Then help me plan one small feature and stop for my approval.

Once you've reviewed the configuration and landed the plan on your integration branch, try this.

> Run the approved phase. Start independent tasks in parallel. Collect decisions in a checkpoint and tell me which ones matter before I leave for eight hours.

**You approve merges by default.** You can delegate them through the repository configuration. Decisions about scope, security and new running costs still follow your approval rules.

## What happens while you're away?

1. **Plan.** The coordinator identifies the longest chain of dependent work and checks worker capacity, overlapping changes and budget limits.
2. **Build and review.** Each worker gets its own Git worktree. Reviewers check the proposed changes and verify fixes. An independent evaluator can exercise product scenarios against a preview.
3. **Check in.** See what shipped, what needs your input and what can run next. If a session ends, the coordinator can reconstruct local assignments and flag uncertain actions for verification.

The work runs in your agent sessions. Keep those sessions running while you're away.

## Inspect a running project

**Visibility & Control** puts the roadmaps, sessions, decisions, merge queue and costs in a single HTML file. Click a blocked epic to see its dependencies, or open a decision to see what your answer affects.

From a configured project, point the command at your Siesta checkout.

```sh
SIESTA=/path/to/siesta/skills/siesta/scripts/siesta.mjs
out=$(mktemp -d)
node "$SIESTA" dashboard > "$out/siesta.html"
echo "$out/siesta.html"
```

Open the file in a browser. Keep it private because it can include checkpoint text and session details. [See how to include GitHub PRs, pause work and export answers](skills/siesta/references/dashboard.md).

For a terminal summary, use the same coordinator.

```sh
node "$SIESTA" plan
node "$SIESTA" attention 480
node "$SIESTA" resume
```

These commands preview the next batch, the impact of waiting eight hours and the recovery plan. [Recovery](skills/siesta/references/recovery.md) explains when to apply repairs. To answer from your phone, [export a private web checkpoint](skills/siesta/references/coordination.md).

## Guides

| I want to… | Start here |
| --- | --- |
| Decide what agents can do on their own | [Permissions and configuration](docs/operations.md) · [Defaults](skills/siesta/assets/defaults.yaml) |
| Run multiple roadmaps in one repository | [Project Lead walkthrough](docs/project-lead.md) · [CLI reference](skills/siesta/references/lead.md) |
| Understand why a task is waiting | [Scheduling](skills/siesta/references/core.md#dynamic-planning) · [Decision priorities](skills/siesta/references/attention.md) |
| Open the cross-agent dashboard | [Visibility & Control](skills/siesta/references/dashboard.md) |
| See progress in Claude Code | [Open the Pulse panel](adapters/claude/README.md#open-it) |
| Coordinate several repositories or use Slack | [Checkpoints and workspaces](skills/siesta/references/coordination.md) |
| Set budgets and verify acceptance scenarios | [Costs and evaluation](skills/siesta/references/measurement.md) |
| Continue after an interruption | [Recovery](skills/siesta/references/recovery.md) |
| Explore all 17 skills | [Roles and example prompts](docs/skills.md) · [GitHub sync](skills/siesta-sync-github/SKILL.md) |
| Upgrade or contribute | [Release notes](CHANGELOG.md) · [Contributing](AGENTS.md) |

## Field notes

[One early project](https://github.com/apuigsech/siesta/issues/2) ran through 42 epics in about 17 days. Its review costs helped shape how Siesta measures reviewer effort. The figures come from one Claude Code project using an earlier configuration. The automated test suite uses a simulated GitHub API.

## Credits

The interview and glossary draw on Matt Pocock's [grilling](https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling) and [domain modeling](https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling) skills (MIT).
