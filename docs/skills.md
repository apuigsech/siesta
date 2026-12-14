# Skills and roles

[Get started](../README.md#get-started) · [Coordinate several roadmaps](project-lead.md)

| Role | Does |
|---|---|
| You, the human | Decide and own what the agents may do on their own |
| Definer | Interviews you and writes the product, the architecture, the decisions and the roadmap |
| Project Lead | Coordinates multiple roadmap managers, shared changes and one human checkpoint when enabled |
| Project manager | Runs a roadmap, starts workers, leads reviews and reports decisions to the Lead or human |
| Worker | Delivers one epic, or a spike's verdict, up to a pull request |
| Reviewer | Reviews a plan or a pull request from one perspective, changing nothing |
| Acceptance evaluator | Checks a preview against independent scenarios |
| Re-checker | Checks, read-only, that the fixes of a review round hold |

Each role can run on its own harness, model and effort. The project manager's effort can differ by
activity, and a reviewer's by pass of the review.

## The skills

| Skill | Does | You might say |
|---|---|---|
| `siesta` | The method, the rules every session keeps, and how to read a repository's configuration. Every other skill builds on it | "What is Siesta?" |
| `siesta-setup` | Writes `.siesta/config.yaml` after a short conversation: who merges, what waits for you, the review panels, how sessions open | "Set up Siesta in this repository" |
| **Define** | | |
| `siesta-interview` | Interviews you in rounds until you both share one understanding, and records what each answer settles. Facts it can find, it finds; decisions it asks | "Grill me about this idea" |
| `siesta-define` | Writes or revises a document later work follows: the product, the architecture, the glossary, a feature, a module's charter | "Let's define the product" |
| `siesta-decide` | Records decisions and open questions in one shape, numbered across every open branch, each with who accepted it and their words | "Note that as a decision" |
| `siesta-plan` | Writes the roadmap: phases with completion criteria, epics with acceptance criteria, spikes for the doubts | "Write the roadmap" |
| `siesta-review` | Coordinates independent review rounds and checks the author's fixes | "Review the plan" |
| **Delegate** | | |
| `siesta-lead` | Coordinates PMs, capacity, merges and decisions across roadmaps | "Run the site and messaging roadmaps together" |
| `siesta-run-roadmap` | The project manager's loop, from starting epics to closing phases and the roadmap | "Run the roadmap" |
| `siesta-launch-worker` | Starts an epic's worker in a session of its own, with its worktree, branch and brief | (the project manager uses it) |
| `siesta-work-epic` | The worker's part: plan, tests first, the code, a check that the tests catch faults, the pull request, the review rounds | (the worker uses it) |
| `siesta-evaluate` | Exercises a preview against held-out product scenarios | "Verify the delivered workflow" |
| `siesta-merge` | Merges at exactly the reviewed head, never past what waits for you, then cleans up after the epic | (the project manager uses it) |
| **Decide** | | |
| `siesta-checkpoint` | Collects what waits for you while you are away, and takes your answers when you are back | "What do you need from me?" |
| `siesta-status` | Where the roadmap stands, with every number counted from the repository | "How is it going?" |
| `siesta-retro` | Looks back over a roadmap for what repeated, and turns it into changes you can accept in a line | "Let's look back on this roadmap" |
| **Add-ons** | | |
| `siesta-sync-github` | Mirrors the plan to GitHub issues and milestones. The repository stays the record | "Sync the plan with GitHub" |
