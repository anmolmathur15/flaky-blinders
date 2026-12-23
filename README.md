# Flaky Blinders

Flaky Blinders finds Jest tests that change outcome when their execution order changes. It saves the smallest passing and failing orders it can reproduce, asks Tirion to propose a targeted repair, and checks that repair in fresh Jest processes before putting it in the morning report for human review.

Built for [Night Shift](https://www.wemakedevs.org/hackathons/nightshift). The [SonarQube Cloud project](https://sonarcloud.io/project/overview?id=anmolmathur15_flaky-blinders) covers Flaky Blinders itself.

## Quick start

Use Node.js 22.18 or newer, npm, Git, and [Tirion CLI](https://www.tirioncode.com/reference/getting-started/install/). The repair worker defaults to `~/.local/bin/tirion`. Export `UPB_API_KEY` in your shell using your University of Paderborn credentials.

```bash
npm ci
npm test
npm run shift -- probe
```

Choose an authorized Git checkout with a committed npm lockfile and Jest 26 using the Jasmine runner. Flaky Blinders snapshots the checkout's committed files at HEAD and installs the pinned dependencies into a disposable workspace. To reproduce the public pilot:

```bash
git clone https://github.com/clarkbw/jest-webextension-mock.git ../flaky-blinders-target
git -C ../flaky-blinders-target checkout --detach cdf594aae40d1cb7b26638ec5a2608ebf65e27db
npm run shift -- plan --target ../flaky-blinders-target
npm run shift -- run --target ../flaky-blinders-target --duration 6h30m \
  --source-url https://github.com/clarkbw/jest-webextension-mock
```

Use `--duration 3m` for a short rehearsal. Use `--max-cases` and `--max-attempts` to cap investigation and repair work, `--max-model-requests` to cap Omega model calls, and `--interval` to pace exploration. `--max-attempts 0` keeps the shift in detection mode. Long shifts continue exploring seeded orders after the repair budget is spent.

The command prints the run ID. Use it to continue a stopped run before its original deadline, regenerate its report, or play back its saved events.

```bash
npm run shift -- resume --run-id RUN_ID
npm run shift -- report --run-id RUN_ID
npm run shift -- replay --run-id RUN_ID --seconds 25
```

Open `runs/RUN_ID/report.md` for review decisions, exact reproductions, evidence, and diffs. The timestamped `events.jsonl` is the source for replay. Run workspaces and checkpoints are local and ignored by Git. Review evidence before sharing it.

## Published run evidence

Reviewed, sanitized artifacts of completed runs are committed under `runs/` so the timestamped log is public and dashboards can be built on real data:

- [Six-hour overnight run](runs/nightshift-2026-12-22/report.md) — [event log](runs/nightshift-2026-12-22/events.jsonl) (3,585 events), [experiment evidence](runs/nightshift-2026-12-22/evidence/) (1,744 files, including repair diffs) and the console `launch.log`.
- [Crash-recovery rehearsal](runs/recovery-rehearsal/report.md) — [event log](runs/recovery-rehearsal/events.jsonl) showing a forced stop and resume without duplicate work.

Each run's `private/` workspace, Omega transcripts, `checkpoint.json` and `owner.sqlite` stay local and are git-ignored; personal paths and credentials are redacted before publishing. To build a UI over the results, consume `events.jsonl` and `evidence/*.json` — their shapes are the `ShiftEvent`, `ReportExperiment` and `ReportCase` types in `src/report/markdown.ts`.

## How a shift works

| Role | Work |
| --- | --- |
| Hunter | Establishes an original-order reference, then runs reversed and seeded orders on the pinned target. |
| Investigator | Replays both outcomes, isolates the test, and removes preceding tests while the observed outcome holds. |
| Fixer | Gives Tirion the reproduction and one relevant test file, then saves the candidate for verification in a separate workspace. |
| Judge | Compares the failing and passing controls, isolated test, original full suite, and an additional seeded order. It screens for test suppression, weakened assertions, missing tests, and regressions. |
| Reporter | Writes a Markdown handover and the offline replay timeline from the recorded results. |

Omega coordinates tool steps and supplies scoped model assessments. The experiment runner and patch verdicts use deterministic checks. A passing candidate is a diff for human review. Full-suite integrity checks and SonarQube analysis are tracked independently because they apply to separate repositories.

The current adapter supports single-project Jest 26 Jasmine targets. Custom orders preserve `describe` boundaries. Timing perturbations, automatic PRs, and other test runners are outside this release.

## SonarQube and development

GitHub Actions runs a clean npm install, TypeScript checking, and application tests. The linked SonarQube project can use automatic analysis of `main` through `.sonarcloud.properties`. To switch deliberately to CI analysis, turn off automatic analysis in SonarQube Cloud, set the GitHub repository variable `SONAR_ANALYSIS_MODE=ci`, and add the `SONAR_TOKEN` GitHub Actions secret. The CI analysis waits for the configured quality gate.

Tirion and its Paderborn model contributed to development of the checkpoint store and reproduction minimizer and are used for repair proposals. Codex and its delegated agents assisted with implementation, verification, and documentation. The runtime uses the Omega TypeScript SDK and the Paderborn Chat Completions gateway.

See [setup and pilot measurements](SETUP.md), [implementation plan](PLAN.md), and [contributor instructions](AGENTS.md). Licensed under [MIT](LICENSE).
