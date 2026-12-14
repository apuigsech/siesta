# Releases

## 0.9.0

- Add a dependency-free CLI for validation, scheduling, reservations, identifier allocation,
  reconciliation and delivery merge preflight. Existing concurrency limits remain in force by default.
- Run the coordinator from the main checkout with the repository configuration on integration.
  See [Core](skills/siesta/references/core.md). Refresh any installed copy of the sync script.

## 0.8.1

- Exclude missing profiles from ready work. Require positive evidence to infer review closure.
- Take merge authority only from the repository. Move any intentional local PM merge grant
  into the reviewed repository configuration through setup.
- Refresh the repository copy of the GitHub sync script when upgrading Siesta.
