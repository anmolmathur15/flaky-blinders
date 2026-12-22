# Flaky Blinders

Flaky Blinders is our flaky test hunter for the Night Shift hackathon.
Omega agents will rerun a repository's tests overnight, investigate
inconsistent results and ask Tirion to propose fixes.
The project has a TypeScript and Node.js setup. The agent workflow is still
to be built.

## Use the local tools

From this directory, enable the project-local Node.js and Omega CLI for the
current terminal session:

```bash
export PATH="$PWD/.tools/node/node_modules/node/bin:$PWD/.tools/omega/node_modules/.bin:$PATH"
node --version
omega --version
```

This changes only the current shell. Node.js and the Omega CLI in `.tools/`
are local to this machine and are not committed. The project's Omega libraries
and TypeScript dependencies are listed in `package.json` and `package-lock.json`;
use `npm ci` to install them after obtaining Node.js 22.18 or newer.

Start Tirion from this folder with `~/.local/bin/tirion`, then configure a model.
Build the project primarily with Tirion and run the agents on Omega.

## University of Paderborn model

The provider settings are in `tirion-settings.toml` and
`omega-providers.json`. Both refer to `UPB_API_KEY` by environment-variable
name; neither contains a key. Start from a terminal where the variable is
exported. If a running Tirion background service cannot see a newly exported
key, restart the service after exporting it.

Tirion's current shared provider settings were reviewed and trusted locally,
and a short prompt returned a response. The trust applies to the file's current
content; changing it requires another review via `/trust` and `/trust trust`.
The settings choose Chat Completions and do not set a reasoning-effort value.

For Omega's CLI, after enabling the local tools above, use:

```bash
export OMEGA_PROVIDERS_FILE="$PWD/omega-providers.json"
omega chat --backend upb --no-onboarding
```

This configures Omega's CLI provider; the future TypeScript agent application
must also wire its own provider to the gateway and read `UPB_API_KEY` at runtime.
The gateway model list and an Omega chat request have been checked, but the
future agent workflow and its tool calls have not yet been implemented or tested.

## Next steps

1. Select an authorized target repository and record its test command. Start
   by reproducing a test that both passes and fails on the same commit.
2. Use Tirion to build the Omega workflow. Save each run's inputs and outcomes
   so the agents can replay failures against a proposed fix and resume after
   a restart without repeating completed work. Timestamp each log entry.
3. Create a public GitHub repository with an open-source license and connect it
   to SonarQube Cloud. The event's quality gate must pass on the main branch.
4. Run the agents unattended for at least six consecutive hours during the event
   and retain the real log. Demonstrate stopping and restarting a job separately.
5. Submit the repo, passing SonarQube project, run log, demo video of at most
   three minutes, and feedback form before the event deadline.

Do not commit credentials or secrets. Check logs and reports before committing
them. `.env.example`, if added, should contain placeholders only.

Official resources: https://www.wemakedevs.org/hackathons/nightshift and
https://www.wemakedevs.org/hackathons/nightshift/rules

## Candidate test suite

A [study of test order in Jest](https://arxiv.org/abs/2501.12680) reported
shared mocks in [jest-webextension-mock](https://github.com/clarkbw/jest-webextension-mock/tree/cdf594aae40d1cb7b26638ec5a2608ebf65e27db).
The table shows short exploratory runs at commit `cdf594a` with Node 22.24.0
and the project's locked Jest 26.6.3. The team's six-hour Omega run is still
to come.

| Test order | Passed | Failed |
| --- | ---: | ---: |
| Original | 173 | 0 |
| Reversed within each suite, including nested groups | 115 | 58 |
| Original with `--clearMocks` | 172 | 1 |
| Reversed with `--clearMocks` | 169 | 4 |

A temporary Jasmine hook reversed the registered order before execution.
These counts measure test outcomes. Several failures can share a cause.
Keep the locked runner for comparisons. A separate Jest 29.7.0 trial
already failed four tests in the original order.

To reproduce a smaller example without a hook, run these commands from a
fresh copy of the target at the linked revision, outside this project.

```bash
npm ci --ignore-scripts
node node_modules/jest/bin/jest.js --runInBand --coverage=false --bail=0 --no-cache --runTestsByPath __tests__/omnibox.test.js --testNamePattern='onInput(Started|Changed)'
node node_modules/jest/bin/jest.js --runInBand --coverage=false --bail=0 --no-cache --runTestsByPath __tests__/omnibox.test.js --testNamePattern=onInputChanged
```

Both tests pass together. The second command fails because
[`onInputChanged` checks the wrong listener](https://github.com/clarkbw/jest-webextension-mock/blob/cdf594aae40d1cb7b26638ec5a2608ebf65e27db/__tests__/omnibox.test.js#L15-L20).
The preceding test leaves a call on `onInputStarted` that satisfies this
assertion. A useful first milestone is for Omega to discover this dependency,
give Tirion the reproduction and verify its patch in isolation, in both
orders and against the original full suite.
