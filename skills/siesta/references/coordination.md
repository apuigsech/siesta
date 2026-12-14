# Checkpoints and workspaces

## A checkpoint on a phone or desktop

Run `siesta checkpoint` in the coordinator checkout. `siesta checkpoint web > /private/path/decisions.html`
renders a self-contained snapshot. Transfer it through a private channel approved by the owner.
Open the file in a browser, choose options or write answers, leave deferred items blank and
download the JSON. There is no server, auto-submit or network dependency.

`siesta answers /private/path/answers.json` checks the snapshot digest and question ids.
Any change to the checkpoint or integration commit invalidates the response. Confirm the
original sender and meaning before applying answers through `siesta-checkpoint`. The digest
detects a stale view. Anyone with the file could produce a valid answer document.

## Optional Slack thread

1. Configure `SIESTA_SLACK_CHANNEL` and `SIESTA_SLACK_USER` as the exact channel and human
   member ids. Supply `SIESTA_SLACK_TOKEN` securely to the process. Use a token authorized
   to post in the chosen channel and read that thread. See the Slack documentation for
   [posting](https://docs.slack.dev/reference/methods/chat.postMessage/) and
   [reading replies](https://docs.slack.dev/reference/methods/conversations.replies/).
2. Preview `siesta checkpoint slack`. Inspect the destination, items and sensitive details.
   With permission to send that checkpoint, run `siesta slack-send <digest> > /private/path/thread.json`.
   That explicit command is the only sender. Never retry a timed-out post without checking Slack.
3. The named person replies in that thread, one answer per line, for example `Q-3 b`.
   `siesta slack-replies /private/path/thread.json` reads the thread, excludes bot and
   unrelated messages, and validates ids and the current digest. Conflicting replies require
   clarification. Read results are proposals pending verification. No command acts on them.
   Respect Slack rate limits and investigate incomplete reads or expired credentials.
4. Use a fresh preview and thread after the checkpoint changes. Keep receipts and exported
   answers outside Git. The default configuration never contacts Slack.

## Roadmaps in several repositories

Use a private JSON manifest outside all repositories. Only the operator chooses checkout paths.

```json
{"repositories":{"api":"/work/api","shop":"/work/shop"}}
```

An epic in shop can declare `external: [api/schema]` in its frontmatter. Each reference is
a manifest alias and epic id. Local `depends_on` still holds unqualified ids. Fetch each
repository first. `siesta workspace /private/path/workspace.json` reports the source commit,
capacity, candidates, blockers and cycles across repositories. It reads local refs only.

Pass `--workspace /private/path/workspace.json` to `next`, `claim <id>` and `verify-merge proof.json`
in the relevant checkout. Unknown, incomplete or cancelled dependencies hold work. With no
manifest an external dependency stays unsatisfied. Recheck all base commits before integration.
Each repository retains its own coordinator, approvals, locks, concurrency and budgets.
There is no cross-repository atomic merge or global worker limit.
