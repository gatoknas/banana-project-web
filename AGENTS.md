# Project Instructions

## Agent Tooling & Workflow
- Shared skills, rules, subagents, and hooks live in `.agents/` with thin bridges in `.opencode/` and `.kilo/` (see `AGENT-TOOLING.md`).
- Follow `.agents/rules/github-project-tracking.md` (`repo:web` on GitHub Projects #6) and `.agents/rules/secret-prevention.md`. Do **not** bypass pre-commit hooks with `git commit --no-verify` (enforced by hooks).
- For non-trivial frontend diffs, optionally run the read-only `web-code-reviewer` subagent before opening a PR and verify any findings against the actual files.

## Build & Validation
Run before completing changes (matches `.github/workflows/web-ci.yml`):

```bash
npm run lint
npm run build
```
