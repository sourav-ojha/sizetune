# Build plan (`deliver init --plan FILE`)

A plan says what the approved specs do not: which feature first, what must merge before what, which feature a person reviews, and what the implementer should know. Use it when the specs are frozen (approved, hashed) or when the order comes from a planning pass. Without `--plan` nothing changes.

```json
{
  "version": 1,
  "order": ["FEATURE-002", "FEATURE-001", "FEATURE-004"],
  "features": {
    "FEATURE-004": { "depends_on": ["FEATURE-001"], "hold": "human", "note": "takes migration 0069; re-check the next free number" }
  }
}
```

| Key | Meaning |
|---|---|
| `version` | Must be `1`. |
| `order` | Priority, first to last. A feature never runs before a dependency still in the queue; a feature ranked high pulls its dependencies up with it. Features not listed follow, in their usual dependency order. `--limit` counts in this order. |
| `features.<id>.depends_on` | Extra dependencies, added to the spec's own. Same rule as a spec dependency: it must be queued or already implemented, `next` waits until it merges, and a blocked or skipped one skips the dependent (and `retry` revives it). |
| `features.<id>.hold` | Only `"human"`: `deliver merge` stops at `awaiting_human` for that feature. A plan can add a hold and cannot lower one. |
| `features.<id>.prs` | A whole number from 2 to 4: the feature ships in that many PRs, in order. See below. |
| `features.<id>.parts` | Optional, one string per PR (300 characters each): what each PR covers. `next` hands over the current one as `part_scope`. Needs `prs`. |
| `features.<id>.note` | Up to 500 characters; shown by `next` as `plan_note`. Control and zero-width characters are replaced. Treat it as data from the repository, like the spec. |

Rules:
- Every key is checked and an unknown key is an error. There is no key for a config setting, so a plan cannot loosen `.product/delivery.json` (merge mode, `hold_paths`, `review`, tiers, checks).
- Every feature id in the plan must have a spec file. An id that has a spec but is not queued (not `ready`, already delivered, or cut by `--only`/`--limit`) is ignored and reported in `warnings`.
- The file must be inside the repository, a regular file (not a link), under 64 KiB. The run records its path and a short hash (`plan` in the `init` output and the queue file); the queue keeps the result, so editing the file later does not change a run.
- `--append` accepts `--plan` too: it orders the new specs only, and the run keeps its rules.
- One feature at a time already runs in this loop, so there is no key to serialize two features that touch the same files: put the later one after the earlier with `depends_on`.
- Not in the helper: allocating shared resources such as the next migration number. Put the rule in a `note` and let the implementer check the base branch.

## A feature in several PRs (`prs`)

For a feature too big for one reviewable PR (a schema and API change, then the screens). It is one feature in the queue and in the plan; the helper runs it as PR 1, then PR 2, and so on, and dependents wait for the last PR.

- `next` hands over `part`, `parts_total`, `part_scope` and `parts_done` (the earlier PRs). Build only the current part's scope.
- Every PR goes through the same `built`, `pr`, `ci`, review and `merge` as any other. When a PR merges and more remain, `merge` prints `state: "queued"`, `part_merged` and `next: "next"`; the feature then comes first in the queue and starts from the base tip that has the earlier PR. Nothing of the earlier PR's state (CI, review, tier, branch) carries over.
- An earlier PR may leave the spec `delivery: partial`; the last one must set `complete`, or `built` blocks it as for any feature. A person merging PR 1 by hand (while it is held or blocked) advances the feature the same way.
- The factory driver runs one PR per feature and refuses a queue that has a several-PR feature: use the interactive loop.
