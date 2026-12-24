<p align="center"><img src="docs/logo.svg" alt="Flaky Blinders. Catches flaky tests while you sleep" width="20%"></p>

<p align="center">
  <a href="https://sonarcloud.io/project/overview?id=anmolmathur15_flaky-blinders"><img src="https://sonarcloud.io/api/project_badges/measure?project=anmolmathur15_flaky-blinders&amp;metric=alert_status" alt="SonarQube quality gate"></a>
  <a href="https://github.com/anmolmathur15/flaky-blinders/actions/workflows/ci.yml"><img src="https://github.com/anmolmathur15/flaky-blinders/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

# Flaky Blinders

A flaky test passes one day and fails the next, on the same code. Flaky Blinders is a crew of five agents that hunts those tests overnight.

It finds Jest tests that change outcome when their execution order changes. It saves the smallest passing and failing orders it can reproduce, asks **Tirion** to propose a targeted repair, and checks that repair in fresh Jest processes before putting it in the morning report for human review.

### Watch the BEST run

https://github.com/user-attachments/assets/655eb98d-cb45-497b-b828-ee3b86715bf8

The 10-minute BEST run in 30 seconds: a replay of the recorded agent handoffs, Tirion repair and target SonarQube result. [Open the BEST dashboard](https://flaky-blinders.vercel.app/best.html) for the evidence and review status.

The [six-hour overnight run](https://flaky-blinders.vercel.app/overnight.html) remains available separately.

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

[Watch the BEST run in 30 seconds](https://flaky-blinders.vercel.app/). Open the BEST dashboard, six-hour overnight dashboard or crash-recovery rehearsal from the homepage to replay saved shifts, search their logs and inspect proposed patches. The [SonarQube rehearsal evidence](src/dashboard/web/evidence.html) is included in the dashboard build.

Run `npm run build:dashboard` to build the public demo into `dist/dashboard-site/`. Open `dist/dashboard-site/index.html` to play the BEST film and access the overnight, recovery and 10-minute BEST dashboards. The static demo uses published run evidence and needs no API key. The BEST replay distinguishes the five Omega agents from external Tirion, GitHub and target SonarQube, and shows only recorded gate outcomes. The earlier six-hour replay retains its original workflow.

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

- [10-minute live SonarQube rehearsal](runs/best-live-20261223-162100/report.md) — [event log](runs/best-live-20261223-162100/events.jsonl), [console log](runs/best-live-20261223-162100/launch.log), [experiment evidence](runs/best-live-20261223-162100/evidence/) and [gate observation](runs/best-live-20261223-162100/gate-enforcement-observation.txt). The console log replaces the local target path with a placeholder.
- [Six-hour overnight run](runs/nightshift-2026-12-22/report.md) — [event log](runs/nightshift-2026-12-22/events.jsonl) (3,585 events), [experiment evidence](runs/nightshift-2026-12-22/evidence/) (1,744 files, including repair diffs) and the console `launch.log`.
- [Crash-recovery rehearsal](runs/recovery-rehearsal/report.md) — [event log](runs/recovery-rehearsal/events.jsonl) showing a forced stop and resume without duplicate work.

In the 10-minute run, Omega coordinated 53 experiments and recorded 58 inconsistent tests. Tirion proposed one repair; the Judge verified five Jest checks, read a passing SonarQube gate with zero unresolved issues for [draft PR #2](https://github.com/anmolmathur15/jest-webextension-mock/pull/2), and marked it ready for human review. The target's `main` requires the SonarQubeCloud check, an up-to-date PR and one human approval, including for administrators. One Omega model assessment was deferred after an invalid evidence receipt; independent experiments continued. A separate pending-check enforcement observation was inconclusive because the displayed status was stale and approval was also missing.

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

The current adapter supports single-project Jest 26 Jasmine targets. Custom orders preserve `describe` boundaries. Automatic draft PR publication is available only with the opt-in target-fork SonarQube mode. Timing perturbations and other test runners remain unsupported.

## Tirion

Tirion writes every repair. For each confirmed case, the Fixer sends Tirion the failing order, the passing order, the error and one test file. Tirion answers with a revised file, working in its own copy of the project with tools denied. If the Judge rejects the patch, the reason goes back to Tirion for another attempt.

In the overnight run Tirion made 11 attempts. The Judge approved 3 and rejected 8. Every patch is kept in the [run evidence](runs/nightshift-2026-12-22/evidence/).

## SonarQube

### Check candidate repairs on a target fork

The Judge opens a draft PR after a Tirion candidate passes Jest. It waits
for SonarQube to analyze that PR's exact head commit. A passing gate with
zero unresolved issues moves the patch to human review. A failed gate
returns findings to Tirion if another attempt is available. An unavailable
result holds the candidate. The event log, report and dashboard record
the decision and link to the PR.

#### Prepare the live test

1. Fork [jest-webextension-mock](https://github.com/clarkbw/jest-webextension-mock/fork)
   under an account that can create branches and PRs on that fork. Keep its
   default branch at `cdf594aae40d1cb7b26638ec5a2608ebf65e27db`.
2. Import that **target fork** into SonarQube Cloud, enable PR analysis
   and wait for its first default-branch analysis to finish. Copy the
   target's project key. The SonarQube project for Flaky Blinders checks
   the tool itself.
3. Install Node.js 22.18 or newer and Tirion. The repair worker expects
   Tirion at `~/.local/bin/tirion`.
4. In a private terminal, set `UPB_API_KEY` for the Paderborn model used by
   Omega and the headless Tirion worker. Set `TARGET_GITHUB_TOKEN` to a
   GitHub token scoped to the target fork, with **Contents** and **Pull
   requests** read/write. Keep both out of recordings, chat and Git.
   The target SonarQube project must be public so the Judge can read its
   results without a SonarQube token.

#### Run one candidate with a small model-call budget

From the Flaky Blinders feature branch, install and test first. These
commands need no credentials.

```bash
npm ci
npm test
```

Clone the target fork once, substituting your GitHub login for `YOUR_NAME`.
If the folder already exists, confirm its pinned revision and reuse it.

```bash
git clone https://github.com/YOUR_NAME/jest-webextension-mock.git ../flaky-blinders-target
git -C ../flaky-blinders-target checkout --detach cdf594aae40d1cb7b26638ec5a2608ebf65e27db
```

In the terminal where you configured the two credentials, run:

```bash
RUN_ID="sonar-gate-$(date +%Y%m%d-%H%M%S)"
npm run shift -- run --target ../flaky-blinders-target --duration 15m \
  --max-cases 1 --max-attempts 1 --max-model-requests 5 \
  --sonar-repo YOUR_NAME/jest-webextension-mock --run-id "$RUN_ID"
```

Use `--sonar-project ACTUAL_PROJECT_KEY` if the target project key differs
from `YOUR_NAME_jest-webextension-mock`. The rehearsal allows one case,
one Tirion repair attempt and at most five Omega model requests. The
15-minute deadline also covers local test execution and SonarQube polling.

Find the `Judge quality-gate` line and PR link in the terminal or
`runs/$RUN_ID/events.jsonl`. A `passed` or `failed` line means the Judge
read an actual result. Check that the PR head matches the analyzed commit.
An `unavailable` line means the candidate was held. Check that the target
fork has PR analysis enabled, the PR received an analysis, and the project
key matches. Read `runs/$RUN_ID/report.md` for the full decision.

If the run was interrupted, use `npm run shift -- resume --run-id "$RUN_ID"`
in the same terminal before the original deadline. Omega reuses the
candidate branch and draft PR. Keep this rehearsal separate from the
published overnight run. After the first live PR check appears in GitHub,
the target owner can require it on the default branch. The tool leaves
merge approval to a person.

### Flaky Blinders project quality gate

[SonarQube Cloud](https://sonarcloud.io/project/overview?id=anmolmathur15_flaky-blinders) analyses Flaky Blinders itself, and the badge at the top shows the current quality gate. The gate first failed on security and reliability. [Commit 8c12514](https://github.com/anmolmathur15/flaky-blinders/commit/8c1251442dc363d4da533f255ae649828c477698) fixed those findings and turned it green.

GitHub Actions runs a clean npm install, TypeScript checking, and application tests. The linked SonarQube project can use automatic analysis of `main` through `.sonarcloud.properties`. To switch deliberately to CI analysis, turn off automatic analysis in SonarQube Cloud, set the GitHub repository variable `SONAR_ANALYSIS_MODE=ci`, and add the `SONAR_TOKEN` GitHub Actions secret. The CI analysis waits for the configured quality gate.

## How it was built

- **Tirion** and its Paderborn model contributed to development of the checkpoint store and reproduction minimizer, and write the repair proposals. Tirion also drafted the candidate PR checker. Codex reviewed and revised its request handling before integration.
- **Omega** runs the agents through its TypeScript SDK and the Paderborn Chat Completions gateway.
- **Codex** and its delegated agents assisted with implementation, verification, and documentation.
- **Claude Code** built the dashboard in `src/dashboard/`, the film and the logo, and updated this README.
- **ChatGPT (OpenCode)** implemented the BEST dashboard replay and verification. A headless Tirion attempt for this dashboard could not run because the checkout's provider settings were not trusted; no trust setting was changed.

## Team

Built by team padercoders:

- Anmol Mathur 
- Niharika Aggarwal
- Mitul Nasit

See [setup and pilot measurements](SETUP.md), [implementation plan](PLAN.md), and [contributor instructions](AGENTS.md). Licensed under [MIT](LICENSE).
