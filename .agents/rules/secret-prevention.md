---
trigger: always_on
description: Prevent private keys, backend secrets, and real .env files from being committed or exposed in the web bundle.
---

# Sensitive Data & Secret Prevention (Frontend Web)

- **Zero client-side secrets:** Never embed private API keys, backend secrets, tokens, or passwords in Vue/TypeScript code, tests, issues, or PRs. Client `VUE_APP_*` variables are public at runtime.
- **Environment files:** Keep real `.env*` files git-ignored; commit only `.env.example` templates with placeholder values.
- **Deterministic enforcement:** Secret scanning runs via `scripts/secret_scanner.py` in pre-commit (`lefthook`) and agent `PreToolUse` hooks/plugins. If blocked, unstage with `git restore --staged <file>` and remove the secret.
