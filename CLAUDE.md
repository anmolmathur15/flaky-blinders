# Flaky Blinders for Claude Code

@AGENTS.md

The shared instructions above govern the project. If your client does not expand imports, read [AGENTS.md](AGENTS.md) before working. Keep shared rules there so Claude and Codex users follow the same guidance.

## Working with the team

- Start from the assigned task in [PLAN.md](PLAN.md). Check [SETUP.md](SETUP.md) for the local provider and target reproduction. Use [README.md](README.md) to distinguish shipped behavior from proposals.
- When helping design a change, prepare a focused Tirion prompt with the task ID, affected files, inputs, expected output and acceptance tests. Keep Tirion central to development.
- When reviewing a patch, identify the exact failure, file and line, then explain how to reproduce it. Check whether the patch still tests the intended behavior. Report any missing evidence.
- For an agent handoff, include the run ID, case ID, last completed step, evidence paths and outstanding action. Keep credentials and raw model conversations out of the handoff.
- Before finishing, summarize the changes and checks actually performed. Update the plan and public documentation only for behavior you verified. Record Claude use in the README when it contributes to the project.
