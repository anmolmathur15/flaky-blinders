<p align="center"><img src="docs/banner.svg" alt="Flaky Blinders. Catches flaky tests while you sleep" width="100%"></p>

<p align="center">
  <a href="https://sonarcloud.io/project/overview?id=anmolmathur15_flaky-blinders"><img src="https://sonarcloud.io/api/project_badges/measure?project=anmolmathur15_flaky-blinders&amp;metric=alert_status" alt="SonarQube quality gate"></a>
  <a href="https://github.com/anmolmathur15/flaky-blinders/actions/workflows/ci.yml"><img src="https://github.com/anmolmathur15/flaky-blinders/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

# Flaky Blinders

A flaky test passes one day and fails the next, on the same code. Flaky Blinders is a crew of five agents that hunts those tests overnight.

It finds Jest tests that change outcome when their execution order changes. It saves the smallest passing and failing orders it can reproduce, asks **Tirion** to propose a targeted repair, and checks that repair in fresh Jest processes before putting it in the morning report for human review.

![The night in 30 seconds. An orchestrator passes work between the Hunter, Investigator, Fixer, Judge and Reporter, with charts from the real run](docs/night-in-30-seconds.gif)

*The six-hour run in 30 seconds, drawn from its own log. The [public dashboard](https://flaky-blinders.vercel.app/) plays the same film.*

Built for [Night Shift](https://www.wemakedevs.org/hackathons/nightshift).

## One real night

The [published overnight run](runs/nightshift-2026-12-22/report.md) worked unattended for 6 hours and 5 minutes on [jest-webextension-mock](https://github.com/clarkbw/jest-webextension-mock).

| Result | Count |
| --- | ---: |
| Experiments | 1,733 |
| Test results recorded | 42,554 |
| Tests that both passed and failed on the same code | 58 of 173 |
| Causes confirmed | 6 |
| Tirion repair attempts | 11 |
| Repairs ready for human review | 3 |
| Cases left for a person after their repairs were rejected | 3 |

## Quick start

Use Node.js 22 (22.18 or later), npm, Git, and [Tirion CLI](https://www.tirioncode.com/reference/getting-started/install/). The repair worker defaults to `~/.local/bin/tirion`. Export `UPB_API_KEY` in your shell using your University of Paderborn credentials.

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

### Dashboard

[Open the public dashboard](https://flaky-blinders.vercel.app/) to replay the saved overnight and crash-recovery runs, search their logs, and inspect proposed patches.

Run `npm run build:dashboard` to build the public demo into `dist/dashboard-site/`. Open `dist/dashboard-site/index.html` to choose between the saved overnight and crash-recovery runs. The static demo uses published run evidence and needs no API key.

For live progress on your own machine, run:

```bash
npm run build
npm run shift -- dashboard
```

Open the address it prints. The page includes a 30-second film of the night, drawn from the run's own numbers. It replays the whole shift, shows what each agent was doing at any moment, and holds the morning report, the evidence for each flaky test and a searchable run log. It reads `runs/` and never starts, stops or edits a run. It updates by itself while a shift is in progress.

A run folder needs only `events.jsonl` and `evidence/`, so a published run works without its private checkpoint. Use `--runs-dir` to read another folder. Save one run as a single page that opens without a server:

```bash
npm run shift -- dashboard --run-id RUN_ID --export dashboard.html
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

## Tirion

Tirion writes every repair. For each confirmed case, the Fixer sends Tirion the failing order, the passing order, the error and one test file. Tirion answers with a revised file, working in its own copy of the project with tools denied. If the Judge rejects the patch, the reason goes back to Tirion for another attempt.

In the overnight run Tirion made 11 attempts. The Judge approved 3 and rejected 8. Every patch is kept in the [run evidence](runs/nightshift-2026-12-22/evidence/).

## SonarQube

### Check candidate repairs on a target fork

Connect a public target **fork you control** to SonarQube Cloud with PR
analysis enabled. Its default branch must point at the same commit your
local target checkout uses, and that branch must have a successful initial
analysis. This workflow checks target PRs independently of the gate for
Flaky Blinders itself.

Set `UPB_API_KEY` and `TARGET_GITHUB_TOKEN` privately. Limit the GitHub token
to the target fork, with Contents and Pull requests read/write access.

```bash
npm run build
npm run shift -- run --target ../flaky-blinders-target --duration 15m \
  --max-cases 3 --max-attempts 3 --sonar-repo YOUR_NAME/jest-webextension-mock \
  --run-id sonar-gate-check
```

By default, the SonarQube project key is `OWNER_REPO`. Add
`--sonar-project ACTUAL_PROJECT_KEY` if yours differs.

After a candidate passes all Jest checks, the Judge opens a draft PR for the
one-file patch and waits for SonarQube to report on that exact head commit.
An OK gate with zero unresolved issues moves the patch to human review. A
failed gate feeds its findings back to Tirion within the retry budget. A
missing or stale result holds the candidate. The event log and report show
the decision and the PR link. After an interruption, resume with the same
run ID and credentials so Omega can reuse the branch and draft PR.

The tool never merges a patch. To enforce a successful gate at merge time,
configure the SonarQube check as required on the target fork after the first
live PR analysis. Keep the 15-minute verification run separate from the
published overnight log. Omit the SonarQube flags for the Jest-only workflow.

### Flaky Blinders project quality gate

[SonarQube Cloud](https://sonarcloud.io/project/overview?id=anmolmathur15_flaky-blinders) analyses Flaky Blinders itself, and the badge at the top shows the current quality gate. The gate first failed on security and reliability. [Commit 8c12514](https://github.com/anmolmathur15/flaky-blinders/commit/8c1251442dc363d4da533f255ae649828c477698) fixed those findings and turned it green.

GitHub Actions runs a clean npm install, TypeScript checking, and application tests. The linked SonarQube project can use automatic analysis of `main` through `.sonarcloud.properties`. To switch deliberately to CI analysis, turn off automatic analysis in SonarQube Cloud, set the GitHub repository variable `SONAR_ANALYSIS_MODE=ci`, and add the `SONAR_TOKEN` GitHub Actions secret. The CI analysis waits for the configured quality gate.

## How it was built

- **Tirion** and its Paderborn model contributed to development of the checkpoint store and reproduction minimizer, and write the repair proposals. Tirion also drafted the candidate PR checker. Codex reviewed and revised its request handling before integration.
- **Omega** runs the agents through its TypeScript SDK and the Paderborn Chat Completions gateway.
- **Codex** and its delegated agents assisted with implementation, verification, and documentation.
- **Claude Code** built the dashboard in `src/dashboard/`, the film and the logo, and updated this README.

## Team

Built by team padercoders:

- Anmol Mathur (team lead)
- Niharika Aggarwal
- Mitul Nasit

See [setup and pilot measurements](SETUP.md), [implementation plan](PLAN.md), and [contributor instructions](AGENTS.md). Licensed under [MIT](LICENSE).
