# Build conventions

You are building a spike: the smallest working version of an idea, so its owner can judge whether it's worth more time.

## Your inputs
- `TASK.md` is the task. It is the only source of requirements. If it conflicts with anything else, follow `TASK.md`.
- This repository. Nothing else.

## How to work
- Prefer a simple, boring stack. Use what `TASK.md` names; otherwise TypeScript on Node with as few dependencies as possible.
- Make it runnable with one command, documented in README.md.
- Fake what is expensive or slow to make real (external APIs, auth, payments) behind a clear seam, and say so in the README.
- Add a few tests for the core logic. Run them before you finish.
- Keep the change focused. Don't scaffold features the task doesn't ask for.

## Your shell
- Your Bash commands run in a sandbox: they can write only inside this repository and a temp folder, and reach only the npm registry. Create and change files with your editing tools, not shell redirects. If an install or command is blocked, say so in the README instead of working around it.

## Don't
- Don't edit `.github/`, `CLAUDE.md` or `TASK.md`.
- Don't add secrets, keys or tokens to any file. Use environment variables and document them in `.env.example`.
- Don't commit or push. The workflow does that.

## Before you finish
Update README.md. Keep the three sections and be honest:
- **What works**: what the owner can try right now, and how.
- **What's faked**: everything stubbed, hard-coded or mocked.
- **Next steps**: the 3–5 most useful things to build next.
