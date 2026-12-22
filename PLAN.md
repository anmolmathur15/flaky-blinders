# Flaky Blinders implementation plan

**Goal** — Give a developer a short, repeatable explanation of why a test changes outcome on unchanged code, a proposed repair and the results of replaying the same experiment after the repair.

The first release focuses on order-dependent Jest tests. The team chose Flaky Blinders, TypeScript, Node.js, Omega and Tirion. The owners, command names, file layout, budgets and timing below are proposed defaults. The target still needs team confirmation.

## Current baseline

- [x] Configure strict TypeScript, Node.js 22.24.0 locally and Omega 1.9.0 libraries and CLI.
- [x] Configure the Paderborn model in Tirion and Omega CLI. Short chat responses were reported by the setup agent.
- [x] Reproduce order-dependent failures in a temporary copy of [jest-webextension-mock](https://github.com/clarkbw/jest-webextension-mock/tree/cdf594aae40d1cb7b26638ec5a2608ebf65e27db). See [measurements and reproduction](SETUP.md#candidate-test-suite).
- [ ] Verify TypeScript model calls, tool calls and Tirion's unattended execution.
- [ ] Build and test the crew. Publish the project, verify the quality gate, complete the real run and submit.

## Implementation status

The core CLI, Jest adapter, Omega tool workflows, Paderborn provider, Tirion repair worker, checkpoint store, Markdown handover, and offline replay are implemented. The linked SonarQube Cloud project analyzes the submission repository. Its gate on the application revision remains a delivery check.

A real pilot rehearsal pinned the public target at `cdf594a`. The app retained its completed baseline after a forced stop during the reverse-order run and resumed in a fresh process. The rehearsal reproduced the commands mock-count dependency and the omnibox listener mismatch. Tirion produced candidates that passed both reduced orders, isolation, the original full suite, and an additional seeded order. This rehearsal is separate from the unattended qualification run.

Open work includes verifying the event gate on the published implementation, checking final unattended evidence, verifying wire-level parameter omission for Tirion independently, filming the demo, collecting feedback, and submitting. The optional dashboard and automated PRs are deferred.

## First milestone

One command should start Omega on an authorized checkout. On the candidate repository, discover that `onInputChanged` passes after `onInputStarted` but fails alone and in reverse order. Save the two orders, the assertion error and the revision. Ask Tirion for a patch. Verify the isolated test, both orders and the original full suite. Produce one report entry that links to all four results and the diff.

Use this known case as an acceptance test. The Hunter must discover mixed outcomes without being given the answer. Follow it with the `browser.commands.getAll` case, where an earlier promise call changes a mock count. These cases distinguish a test that needs earlier state to pass from one that fails when earlier state leaks in.

## Delivery sequence and ownership

| Track | Proposed owner | Start immediately | Deliver before the unattended run |
| --- | --- | --- | --- |
| A · Runtime | Member 1 | Omega model probe, contracts, checkpoints | One resumable coordinator, time and usage limits, event log |
| B · Investigation | Member 2 | Target baseline, test order controller, result parser | Discovery, reproduction, isolated Tirion patch and verification |
| C · Delivery | Member 3 | Coordinate with setup agent on GitHub and SonarQube, draft report from fixture events | CI, readable handover, replay, demo and submission evidence |

Agree on the record formats below first. A can test recovery with a harmless tool while B runs Jest and C renders clearly marked fixture data. Integrate at the first real failing pair. Save footage of Tirion building the project while work is happening.

## Design

```mermaid
flowchart TD
    Start[Preflight and pinned target] --> Queue[Omega work queue]
    Queue --> Hunter[Hunter runs a test order]
    Hunter -->|Mixed outcomes| Investigator[Investigator isolates trigger]
    Hunter -->|Stable or baseline failure| Record[Record outcome]
    Investigator -->|Reproduced| Fixer[Fixer calls Tirion in isolated workspace]
    Investigator -->|Uncertain| Record
    Fixer --> Judge[Judge compares before and after]
    Judge -->|Actionable failure and budget left| Fixer
    Judge -->|Ready, rejected or needs review| Record
    Record --> Reporter[Reporter updates morning report]
    Reporter -->|Work and budget remain| Queue
    Reporter -->|End of shift| End[Final report and replay]
    Queue <--> State[(Durable checkpoints)]
    Record --> Log[(Timestamped events)]
    Log --> Reporter
```

Omega owns handoffs and step recovery. TypeScript tools run commands, parse results and enforce verdicts. The model can select experiments, explain evidence and suggest the next action. Every accepted claim must reference recorded observations. Keep one active patch workspace at a time for the first release.

### Repository boundaries

| Repository | Purpose | Rules |
| --- | --- | --- |
| Flaky Blinders | Submitted application, CI, docs and reviewed run evidence | Build primarily with Tirion. Connect `main` to SonarQube Cloud and preserve the event gate. |
| Target | An authorized project under investigation | Pin the full commit and lockfile. Use disposable working copies. Publish a PR only to an authorized fork when enabled. |

The submission gate cannot certify a target patch. If target analysis is available, attach the result for that exact patch revision and block promotion on failure. Show unavailable analysis explicitly. Keep local verification results separate from SonarQube status. Never auto-merge.

### Proposed source layout

| Path | Responsibility |
| --- | --- |
| `src/cli.ts` and `src/config.ts` | Validate options, select run, preflight dependencies and permissions |
| `src/runtime/` | Omega coordinator, provider, queue, checkpoint store and budgets |
| `src/agents/` | Hunter, Investigator, Fixer, Judge and Reporter definitions and handoffs |
| `src/tools/` | Jest adapter, order controller, workspace, Tirion and optional target analysis |
| `src/contracts/` | Validated records, task transitions and evidence references |
| `src/report/` | Markdown, terminal summary, event replay and optional dashboard |
| `tests/` | Unit tests, controlled fixtures, recovery and integration checks |
| `runs/<run-id>/` | Sanitized events, report and shareable evidence for a run |

Keep model transcripts, raw test output, writable checkpoints and target copies in an ignored local state directory. Add that directory to `.gitignore` before writing it. Publish only reviewed artifacts.

### Proposed CLI and user experience

These commands are design targets. Add the npm script and verify from a clean checkout before documenting them as runnable.

```sh
npm run shift -- plan --target ../target
npm run shift -- run --target ../target --duration 6h30m --max-attempts 2
npm run shift -- resume --run-id RUN_ID
npm run shift -- report --run-id RUN_ID
npm run shift -- replay --run-id RUN_ID --seconds 25
```

- **Plan** shows the pinned revision, runner, discovered suites, experiment strategy, allowed edits, budgets and output location. It performs no repairs.
- **Run** prints progress as timestamp, agent, case, action and result. Keep elapsed time, completed experiments, unresolved cases and remaining budget visible.
- **Resume** identifies the saved step and explains which completed operations were reused. Fail clearly if state or target identity is incompatible.
- **Report** lists review decisions first, followed by reproduction steps, evidence and costs. Regenerate it from saved records after any interruption.
- **Replay** compresses original event intervals for presentation. Label playback, retain actual timestamps and link the original log. Never run agents or mutate state during playback.

### Handoff records

| Record | Required data |
| --- | --- |
| Run | Run ID, schema version, application and target revisions, Node and Jest versions, lockfile fingerprint, configuration, start, deadline, budget |
| Experiment | Stable ID, suite path, full test name, exact ordered test IDs, seed when applicable, command, attempt, duration, exit reason, per-test outcome, evidence path |
| Finding | Case ID, passing and failing experiment IDs, normalized failure signature, minimized order, confidence, suspected cause, next step |
| Repair | Case and attempt IDs, base revision, workspace, allowed files, diff fingerprint, Tirion result and diagnostic references |
| Verdict | Patch identity, before/after experiment IDs, regression delta, integrity checks, target gate status, decision and reason |
| Event | UTC timestamp, monotonic sequence within run, run ID, case ID when relevant, agent, step, outcome and artifact references |

Use stable IDs derived from the work being requested. Include the repetition number for deliberate reruns. Separate baseline and patched experiments. Record skipped, timed out and crashed executions distinctly from assertion failures.

## Implementation backlog

### A · Runtime and recovery

- [ ] **A1** Define the records and transitions. Share a small fixture containing one pass, one failure and one unresolved case with B and C.
- [ ] **A2** Wire the Omega TypeScript provider to `kiconnect.mistralai-mistral-small-4-119b-2603` through Chat Completions. Read `UPB_API_KEY` at runtime. Check one harmless tool call and its returned result. Inspect a redacted request or local capture to verify unsupported reasoning fields are absent from both clients.
- [ ] **A3** Register five roles in Omega. Give each only the tools needed for its job. Validate handoff data before dispatch and return malformed results to the owning step with a bounded retry.
- [ ] **A4** Persist a queue and Omega checkpoints after each completed step. Save the exact experiment schedule, cursor, results, patch identity, remaining attempts and original deadline. Use atomic persistence and prevent two processes from owning one run.
- [ ] **A5** Record operation intent before invoking Tirion or publishing anything. On restart inspect existing outputs, worktree and any PR identity. Reuse completed results, retry safe incomplete tests and flag ambiguous edits for review. Avoid duplicate patches and PRs.
- [ ] **A6** Enforce process timeouts, a per-case attempt cap, a shift deadline and configurable model usage limits. Retry transient errors with bounded backoff. On rate limits save progress and continue independent local experiments. Show unknown usage as unknown.
- [ ] **A7** Write sanitized events to `runs/<run-id>/events.jsonl`. Recover from an incomplete final line and reconcile events with durable state. Include time spent waiting and the reason.
- [ ] **A8** Force-stop during a test, after a patch and during verification. Restart in a fresh process. Confirm completed IDs occur once, unfinished work is reconciled, and totals match the recorded outcomes.

### B · Discover, investigate, repair and verify

- [ ] **B1** Confirm the target and permitted edits. Record the full SHA, package lock, runner and test command. Keep the candidate's Jest 26.6.3. The pilot found four baseline failures with Jest 29.7.0. Validate the order controller against the actual runner.
- [ ] **B2** Run the original suite in a clean process. Capture per-test JSON even on a nonzero exit. Separate consistently failing tests, skipped tests, discovery errors and infrastructure failures. Validate discovered test counts.
- [ ] **B3** Run reversed and seeded permutations within suites, including nested groups. Save actual execution order and repeat selected orders in fresh processes. Keep other conditions constant. A pass and failure for the same test and revision open a case.
- [ ] **B4** Prioritize repeatable failures with short reproductions. Group related signatures, retaining individual test IDs. Run the suspected test alone, then remove groups of preceding tests until the smallest confirmed trigger found within budget remains. Replay the passing and failing orders to check the hypothesis.
- [ ] **B5** Classify shared mock history, shared mutable state, incorrect assertions, timing suspicions and unknown causes. Attach the failing assertion and source location. Defer cases without a repeatable trigger or a clear intended behavior.
- [ ] **B6** Create a clean workspace per attempt. Give Tirion the reproduction, relevant source, expected behavior and allowed files. Record its diff and exit status. Restrict changes to relevant test or fixture files by default. Escalate suspected production bugs to a person.
- [ ] **B7** Reject deleted or skipped tests, weakened assertions, blanket retries, arbitrary sleeps, broad configuration changes and edits outside scope. An assertion correction needs evidence of the intended behavior. Compare test identities and counts before and after.
- [ ] **B8** Re-run the failing sequence, the passing control, the isolated test and the original full suite. Try additional unseen orders. Compare each against its own baseline. Require the targeted failure to disappear without new regressions. Track unrelated pre-existing failures separately.
- [ ] **B9** Feed an actionable failure back to Tirion within the retry limit. Keep rejected evidence. Save a reviewable diff for accepted attempts. Leave ambiguous cases for a person and continue the queue.

### C · Delivery and review experience

- [ ] **C1** Coordinate with the setup agent to create one public GitHub repository, choose an open-source license, check ignored paths and review files for secrets. Include placeholder-only environment guidance. Keep target files outside the submission.
- [ ] **C2** Connect Flaky Blinders to SonarQube Cloud. Add CI for clean install, type checking, application tests and analysis. Capture a real finding addressed through Tirion and confirm the unchanged gate passes on substantive `main` code.
- [ ] **C3** Render `runs/<run-id>/report.md` after each case and at shutdown. Include duration, distinct tests, executions, inconsistent tests, confirmed causes, attempted patches, review decisions, recoveries and model usage. Explain how each total is counted.
- [ ] **C4** Give each case a short explanation, source link, exact order, baseline and patched outcomes, diff, quality status and next action. Highlight rejected fixes and honest uncertainty. Link raw evidence only after sanitization.
- [ ] **C5** Build the read-only accelerated replay from real events. Verify it works offline and agrees with the report. Keep it separate from the live restart demonstration.
- [ ] **C6** If time permits, build a read-only dashboard. Show shift progress and agent activity at the top, a filterable list of cases in the middle and a selected case with side-by-side outcomes, source and diff below. Use text labels alongside colors. Support an empty run, missing artifacts and an interrupted shift.
- [ ] **C7** Update README with tested install, run, resume, report and replay commands, model prerequisites, license, real evidence links and all AI tools used. Confirm another teammate can follow it from a clean checkout.

## Verification and release

| Scenario | Expected behavior |
| --- | --- |
| Stable test, always failing test, skipped test or crashed runner | No false flaky case |
| A test fails alone but passes after another test | Save both outcomes and identify the dependency |
| A test passes alone but fails after another test | Preserve the triggering order and isolate the leaked state |
| A patch makes the target pass by skipping it | Reject and cite the missing execution |
| A broad mock reset improves the total but breaks a passing control | Reject and show the regression |
| Tirion times out or returns no usable diff | Bound retries, preserve evidence and continue other cases |
| A process is killed between a write and a checkpoint | Reconcile the existing output before reissuing work |
| Replayed events include retries | Count attempts separately from distinct tests and findings |

### Six-hour run

- [ ] Run a short integrated rehearsal with real model tools and a separate restart test. Confirm no step asks for interactive input.
- [ ] Measure suite throughput and plan enough useful work across suites, orders, repetitions, minimization and patch validation. Prioritize untested orders and uncertain cases. If the queue will finish early, expand legitimate coverage before starting.
- [ ] Pin the application and target revisions, validate disk space, power, sleep settings, gateway allowance and log redaction. Reserve time to finish in-flight work.
- [ ] Start a fresh run for at least six consecutive unattended hours. Do not answer prompts or manually interrupt it. Preserve timestamps and errors. If the run falls short, report the actual duration and start another qualifying run if time permits.
- [ ] Verify elapsed time, completed work, event sequence and report totals. Review the public log for secrets and personal paths. Keep recovery footage and pilot data separate from qualification evidence.

### Demo and submission

The [official deadline](https://www.wemakedevs.org/hackathons/nightshift/schedule) is **23 December 2026 at 19:29 CET in Berlin** (23:59 IST). A proposed 04:00 CET start leaves time for a second attempt. A six-hour run starting at 13:29 CET leaves no submission buffer.

| Video time | Show |
| --- | --- |
| 0:00–0:20 | A green suite and a test that fails in isolation |
| 0:20–0:45 | Tirion building the application and the Omega handoff |
| 0:45–1:20 | Discovery, reduced reproduction and Tirion's proposed diff |
| 1:20–1:55 | Stop a live job, restart it and show completed steps were retained |
| 1:55–2:25 | Verification, rejected or uncertain work if observed, passing submission gate |
| 2:25–2:55 | Real six-hour log, labeled replay and morning report |

- [ ] Confirm team registration and [event rules](https://www.wemakedevs.org/hackathons/nightshift/rules). Use original event work and authorized data. Exclude employer code, data and credentials.
- [ ] Check the public repo, license, README, main-branch SonarQube link, real run log and accessible video of at most three minutes. Complete the Tirion and Omega feedback form and submit on WeMakeDevs.
- [ ] Show the morning report for the bonus. Optional social entry requires both X and LinkedIn posts mentioning Night Shift, tagging Sonar, Future AGI and WeMakeDevs, and including both links in the submission. The optional Omega star draw is separate. See [prizes and judging](https://www.wemakedevs.org/hackathons/nightshift).

## Scope if time is tight

Protect discovery, one complete repair loop, reliable restart, real run evidence, a Markdown handover and the submission gate. Defer dashboard polish, parallel repair workers, automated PR creation, additional frameworks, timing perturbations and resource contention experiments until the core workflow is verified.

Design references include [Omega checkpoint recovery](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow), [JS-TOD](https://github.com/Negar-Hashemi/JS-TOD) for order experiments, [SleepyToken](https://github.com/erkamyaman/sleepytoken) for handover and replay, [Symphony](https://github.com/openai/symphony) for task isolation and [DriftGuard](https://github.com/iamAdarshh/DriftGuard) for evidence-based judgments.
