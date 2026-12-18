# Review of <target>, round <n>

- **What:** <the pull request and its branch at the reviewed commit, or the roadmap>, for <its epic or its phases>.
- **Validation base:** <integration commit used by the checks, for a pull request>.
- **Pass:** <a round of the panel, or the closing pass>, at the <effort> effort<; when every round runs at the `closing` effort, why>.
- **Profile:** <the item's profile, or `default`; for a plan or a pull request outside any item, `none`>.
- **Panel:** <how many reviewers; when `reviewers` has classes or the item has a profile, the class of this change and the reason; for a security change under a profile, what of the profile was set aside; any substitution; or "not independent", when the lead reviewed alone, and why>.
- **Blocking:** <the blocking severities>. **Rounds:** <n> of <max_rounds>.
- **Outcome:** <changes requested, or nothing left open>.

## Cost

| Reviewer | Perspectives | Harness, model and effort | Tokens | Tool calls | Ran for |
|---|---|---|---|---|---|
| R1 | <its perspectives> | <harness, model, effort> | <as the harness reports them, or "not reported"> | <n, or "not reported"> | <how long, or "not reported"> |

## Findings

### F-1 · <severity> · <title>

- **Where:** <file and line, or the plan's passage>
- **What happens:** <the input, what comes out, what should come out>
- **Why it matters:** <the broken requirement or concrete harm, who is affected and how the situation can arise>
- **A fix must bring:** <the required result and how to verify it. For unnecessary complexity, show a simpler alternative with the same guarantees.>
- **Found by:** <each reviewer that reported it, with its perspective and its effort, such as "R2, security, high">, in round <n>.

## Notes

- <What is not a finding, such as a phrase or a count in the pull request's body, and what the merge message will say instead; or "None".>

## Discarded

- <A reported finding the lead could not confirm, and why.>

## Fixes the lead checked

<After the author's answer: each fix that `recheck` left to the lead; or "None".>

- **F-3:** <what was read in the diff, and what it showed.>

## For the human

<Hypotheses and questions this round raised, for the checkpoint; or "Nothing".>
