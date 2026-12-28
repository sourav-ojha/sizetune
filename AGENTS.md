# Rules for agents

## Releases (`dev` to `main`)

- Make releases with `pnpm release:prod`. Without that tool, copy what it does: cut a new branch `release/YYYYMMDD-HHmmss` from `dev` and open the pull request into `main` from it, titled `Release: D Month YYYY`.
- Never open a pull request into `main` from any other branch, and never reuse a session or feature branch (`claude/...`, `feat/...`, `fix/...`) for a release. If your session may only push to its own branch, stop and ask the owner.
- Before asking to merge, read the branch name of the pull request and say it. CI (`release-branch` in `ci.yml`) fails any other name; `release-cli publish` refuses it too.
- Merging a release deploys to sizetune.com. Merge only when the owner asks for that pull request.
