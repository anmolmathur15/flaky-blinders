# Flaky Blinders morning report

**completed** · 0h 3m 0s · run recovery-rehearsal
Started 2026-12-22T22:40:11.211Z · deadline 2026-12-22T22:43:11.211Z · [event log](events.jsonl)

Target revision `cdf594aae40d1cb7b26638ec5a2608ebf65e27db` · Jest 26.6.3
Lockfile fingerprint `f13e7bd09cb6de89b350231e94ae5c80295b25f14d49169495336778ad71eec9`

## Review queue

- 3 patches ready for human review.
- 0 actively investigated cases still open.
- 55 mixed outcomes awaiting isolated reproduction.

### browser.browserAction getBadgeBackgroundColor

**ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
A preceding test induces the observed failing outcome.
[Test source](https://github.com/clarkbw/jest-webextension-mock/blob/cdf594aae40d1cb7b26638ec5a2608ebf65e27db/__tests__/browserAction.test.js)

| Reproduction | Exact executed order | Evidence |
| --- | --- | --- |
| Passing control | \_\_tests\_\_/browserAction.test.js::browser.browserAction getBadgeBackgroundColor | [b03e2e514bf93b697cec](evidence/b03e2e514bf93b697cec.json) |
| Failure | \_\_tests\_\_/browserAction.test.js::browser.browserAction getBadgeBackgroundColor promise → \_\_tests\_\_/browserAction.test.js::browser.browserAction getBadgeBackgroundColor | [1af49a42c51d17a48756](evidence/1af49a42c51d17a48756.json) |
| Isolated | \_\_tests\_\_/browserAction.test.js::browser.browserAction getBadgeBackgroundColor | [e71c3e66fdfafbbaef51](evidence/e71c3e66fdfafbbaef51.json) |

Failure · Error: expect(jest.fn()).toHaveBeenCalledTimes(expected) Expected number of calls: 1 Received number of calls: 2 at Object.&lt;anonymous&gt; (&lt;target&gt;/\_\_tests\_\_/browserAction.test.js:78:59) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:45:12 at new Promise (&lt;anonymous&gt;) at mapper (&lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:28:19) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:75:41

- Attempt 1 · **ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
  - [Review diff](evidence/edc1b6d7cd55c0f77fe0-repair-1.diff)
  - Before and after evidence · [1af49a42c51d17a48756](evidence/1af49a42c51d17a48756.json), [d2ac771e5cd8dda13949](evidence/d2ac771e5cd8dda13949.json), [b03e2e514bf93b697cec](evidence/b03e2e514bf93b697cec.json), [9ba3afdc05e709d9451b](evidence/9ba3afdc05e709d9451b.json), [e71c3e66fdfafbbaef51](evidence/e71c3e66fdfafbbaef51.json), [91b239bfd5e77e1fa5c2](evidence/91b239bfd5e77e1fa5c2.json), [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json), [7dacd3e23520eb529a5a](evidence/7dacd3e23520eb529a5a.json), [8a56ede412cc1e7b9ed5](evidence/8a56ede412cc1e7b9ed5.json), [031c84482e4565cb2793](evidence/031c84482e4565cb2793.json)
  - Target SonarQube unavailable

### chrome.omnibox.onInputChanged.addListener

**ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
A preceding test is needed for the observed passing outcome.
[Test source](https://github.com/clarkbw/jest-webextension-mock/blob/cdf594aae40d1cb7b26638ec5a2608ebf65e27db/__tests__/omnibox.test.js)

| Reproduction | Exact executed order | Evidence |
| --- | --- | --- |
| Passing control | \_\_tests\_\_/omnibox.test.js::chrome.omnibox.onInputStarted.addListener → \_\_tests\_\_/omnibox.test.js::chrome.omnibox.onInputChanged.addListener | [d832b1e137e2c7caa723](evidence/d832b1e137e2c7caa723.json) |
| Failure | \_\_tests\_\_/omnibox.test.js::chrome.omnibox.onInputChanged.addListener | [7ddfbbfe3b6652242909](evidence/7ddfbbfe3b6652242909.json) |
| Isolated | \_\_tests\_\_/omnibox.test.js::chrome.omnibox.onInputChanged.addListener | [7aaaef72e73183ef8796](evidence/7aaaef72e73183ef8796.json) |

Failure · Error: expect(jest.fn()).toBeCalled() Expected number of calls: &gt;= 1 Received number of calls: 0 at Object.&lt;anonymous&gt; (&lt;target&gt;/\_\_tests\_\_/omnibox.test.js:20:53) at Object.asyncJestTest (&lt;target&gt;/node\_modules/jest-jasmine2/build/jasmineAsyncInstall.js:106:37) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:45:12 at new Promise (&lt;anonymous&gt;) at mapper (&lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:28:19) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:75:41

- Attempt 1 · **ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
  - [Review diff](evidence/ebd8776445a6dd648c7e-repair-1.diff)
  - Before and after evidence · [7ddfbbfe3b6652242909](evidence/7ddfbbfe3b6652242909.json), [38ca1e2a96e99dcaf344](evidence/38ca1e2a96e99dcaf344.json), [d832b1e137e2c7caa723](evidence/d832b1e137e2c7caa723.json), [a392358996bcf7cdbf89](evidence/a392358996bcf7cdbf89.json), [7aaaef72e73183ef8796](evidence/7aaaef72e73183ef8796.json), [ee51c8195ca106ada7bc](evidence/ee51c8195ca106ada7bc.json), [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json), [43f6c4d6f25c4baa9cb7](evidence/43f6c4d6f25c4baa9cb7.json), [4176a7798293fb4cebf7](evidence/4176a7798293fb4cebf7.json), [082730cb876c31c04784](evidence/082730cb876c31c04784.json)
  - Target SonarQube unavailable

### browser.commands getAll

**ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
A preceding test induces the observed failing outcome.
[Test source](https://github.com/clarkbw/jest-webextension-mock/blob/cdf594aae40d1cb7b26638ec5a2608ebf65e27db/__tests__/commands.test.js)

| Reproduction | Exact executed order | Evidence |
| --- | --- | --- |
| Passing control | \_\_tests\_\_/commands.test.js::browser.commands getAll | [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json) |
| Failure | \_\_tests\_\_/commands.test.js::browser.commands getAll promise → \_\_tests\_\_/commands.test.js::browser.commands getAll | [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json) |
| Isolated | \_\_tests\_\_/commands.test.js::browser.commands getAll | [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json) |

Failure · Error: expect(jest.fn()).toHaveBeenCalledTimes(expected) Expected number of calls: 1 Received number of calls: 2 at Object.&lt;anonymous&gt; (&lt;target&gt;/\_\_tests\_\_/commands.test.js:6:37) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:45:12 at new Promise (&lt;anonymous&gt;) at mapper (&lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:28:19) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:75:41

- Attempt 1 · **ready for human review** · Reduced failure, passing control, isolated test, full suite and unseen order passed verification. Review assertion intent before merging.
  - [Review diff](evidence/8d11bb5e70a624cda57e-repair-1.diff)
  - Before and after evidence · [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json), [3b87fa6fe5b688439560](evidence/3b87fa6fe5b688439560.json), [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json), [e0d9d6cbb7970a774586](evidence/e0d9d6cbb7970a774586.json), [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json), [4e01cb5fd325a4fb94ce](evidence/4e01cb5fd325a4fb94ce.json), [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json), [a705f8495ac74cc912a8](evidence/a705f8495ac74cc912a8.json), [bbbb3293388f04c9fe9c](evidence/bbbb3293388f04c9fe9c.json), [4b24b8b14563a146298a](evidence/4b24b8b14563a146298a.json)
  - Target SonarQube unavailable

## Awaiting reproduction

- browser.runtime connect · \_\_tests\_\_/runtime.test.js
- browser.downloads search · \_\_tests\_\_/downloads.test.js
- browser.downloads resume · \_\_tests\_\_/downloads.test.js
- browser.downloads removeFile · \_\_tests\_\_/downloads.test.js
- browser.downloads pause · \_\_tests\_\_/downloads.test.js
- browser.downloads getFileIcon · \_\_tests\_\_/downloads.test.js
- browser.downloads erase · \_\_tests\_\_/downloads.test.js
- browser.downloads download · \_\_tests\_\_/downloads.test.js
- browser.downloads cancel · \_\_tests\_\_/downloads.test.js
- browser.downloads acceptDanger · \_\_tests\_\_/downloads.test.js
- browser.storage managed clear · \_\_tests\_\_/storage.test.js
- browser.storage managed remove · \_\_tests\_\_/storage.test.js
- browser.storage managed set · \_\_tests\_\_/storage.test.js
- browser.storage managed getBytesInUse · \_\_tests\_\_/storage.test.js
- browser.storage managed get promise · \_\_tests\_\_/storage.test.js
- browser.storage managed get a invalid key · \_\_tests\_\_/storage.test.js
- browser.storage managed get an object key · \_\_tests\_\_/storage.test.js
- browser.storage managed get an array key · \_\_tests\_\_/storage.test.js
- browser.storage managed get a string key · \_\_tests\_\_/storage.test.js
- browser.storage local clear · \_\_tests\_\_/storage.test.js
- browser.storage local remove · \_\_tests\_\_/storage.test.js
- browser.storage local set · \_\_tests\_\_/storage.test.js
- browser.storage local getBytesInUse · \_\_tests\_\_/storage.test.js
- browser.storage local get promise · \_\_tests\_\_/storage.test.js
- browser.storage local get a invalid key · \_\_tests\_\_/storage.test.js
- browser.storage local get an object key · \_\_tests\_\_/storage.test.js
- browser.storage local get an array key · \_\_tests\_\_/storage.test.js
- browser.storage local get a string key · \_\_tests\_\_/storage.test.js
- browser.storage sync clear · \_\_tests\_\_/storage.test.js
- browser.storage sync remove · \_\_tests\_\_/storage.test.js
- browser.storage sync set · \_\_tests\_\_/storage.test.js
- browser.storage sync getBytesInUse · \_\_tests\_\_/storage.test.js
- browser.storage sync get promise · \_\_tests\_\_/storage.test.js
- browser.storage sync get a invalid key · \_\_tests\_\_/storage.test.js
- browser.storage sync get an object key · \_\_tests\_\_/storage.test.js
- browser.storage sync get an array key · \_\_tests\_\_/storage.test.js
- browser.storage sync get a string key · \_\_tests\_\_/storage.test.js
- browser.tabs sendMessage · \_\_tests\_\_/tabs.test.js
- browser.tabs remove · \_\_tests\_\_/tabs.test.js
- browser.tabs create · \_\_tests\_\_/tabs.test.js
- chrome.notifications getPermissionLevel · \_\_tests\_\_/notifications.test.js
- chrome.notifications getAll · \_\_tests\_\_/notifications.test.js
- chrome.notifications clear · \_\_tests\_\_/notifications.test.js
- chrome.notifications update · \_\_tests\_\_/notifications.test.js
- chrome.notifications create · \_\_tests\_\_/notifications.test.js
- browser.browserAction getBadgeText · \_\_tests\_\_/browserAction.test.js
- browser.browserAction getPopup · \_\_tests\_\_/browserAction.test.js
- browser.browserAction getTitle · \_\_tests\_\_/browserAction.test.js
- browser.geckoProfiler getSymbols · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler getProfileAsArrayBuffer · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler getProfile · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler resume · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler pause · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler start · \_\_tests\_\_/geckoProfiler.test.js
- browser.geckoProfiler stop · \_\_tests\_\_/geckoProfiler.test.js

## Totals

- Distinct tests: 173 unique executed test IDs.
- Executions: 1503 passed or failed outcomes across 70 experiment records.
- Inconsistent tests: 58 cases on the pinned original revision.
- Confirmed order dependencies: 3.
- Tirion attempts: 3.
- Recoveries: 1 recovery events.
- Omega model requests: 14 · token usage: 15459 input, 2538 output.

## Experiment evidence

| Experiment | Roles / order | Passed | Failed | Result |
| --- | --- | ---: | ---: | --- |
| [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json) | Hunter · target · original | 173 | 0 | completed · 2207 ms |
| [bfa944e3378af9270498](evidence/bfa944e3378af9270498.json) | Hunter · target · reverse | 115 | 58 | completed · 2110 ms |
| [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1366 ms |
| [976b443ef30745f3dd4e](evidence/976b443ef30745f3dd4e.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1261 ms |
| [270f95a7956a727f5f3b](evidence/270f95a7956a727f5f3b.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 2 | 1 | completed · 1403 ms |
| [cdecd5ecbe620526b0b6](evidence/cdecd5ecbe620526b0b6.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1308 ms |
| [b8131b30a3444c679b01](evidence/b8131b30a3444c679b01.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 1 | completed · 1365 ms |
| [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1224 ms |
| [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 1 | completed · 1389 ms |
| [bbbb3293388f04c9fe9c](evidence/bbbb3293388f04c9fe9c.json) | Judge · target · seeded · \_\_tests\_\_/commands.test.js · 452272573 | 3 | 0 | completed · 1139 ms |
| [3b87fa6fe5b688439560](evidence/3b87fa6fe5b688439560.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 2 | 0 | completed · 1228 ms |
| [e0d9d6cbb7970a774586](evidence/e0d9d6cbb7970a774586.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1142 ms |
| [4e01cb5fd325a4fb94ce](evidence/4e01cb5fd325a4fb94ce.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1188 ms |
| [a705f8495ac74cc912a8](evidence/a705f8495ac74cc912a8.json) | Judge · patched · original | 173 | 0 | completed · 1916 ms |
| [4b24b8b14563a146298a](evidence/4b24b8b14563a146298a.json) | Judge · patched · seeded · \_\_tests\_\_/commands.test.js · 452272573 | 3 | 0 | completed · 1275 ms |
| [add77e8eaf36a95cba35](evidence/add77e8eaf36a95cba35.json) | Hunter · target · seeded | 139 | 34 | completed · 1695 ms |
| [7aaaef72e73183ef8796](evidence/7aaaef72e73183ef8796.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 0 | 1 | completed · 1105 ms |
| [b3ad8262d8157bbdb393](evidence/b3ad8262d8157bbdb393.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 3 | 0 | completed · 1122 ms |
| [adf756f7e1eca7cee2db](evidence/adf756f7e1eca7cee2db.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 1 | 1 | completed · 1154 ms |
| [60dccc75ee7bab54cbd2](evidence/60dccc75ee7bab54cbd2.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 0 | 1 | completed · 1113 ms |
| [3092a4a44702ad3ac7f3](evidence/3092a4a44702ad3ac7f3.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 2 | 0 | completed · 1137 ms |
| [03a82c4151dbdb141a81](evidence/03a82c4151dbdb141a81.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 0 | 1 | completed · 1132 ms |
| [d832b1e137e2c7caa723](evidence/d832b1e137e2c7caa723.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 2 | 0 | completed · 1118 ms |
| [7ddfbbfe3b6652242909](evidence/7ddfbbfe3b6652242909.json) | Investigator · target · custom · \_\_tests\_\_/omnibox.test.js | 0 | 1 | completed · 1113 ms |
| [4176a7798293fb4cebf7](evidence/4176a7798293fb4cebf7.json) | Judge · target · seeded · \_\_tests\_\_/omnibox.test.js · 2972814249 | 4 | 0 | completed · 1095 ms |
| [38ca1e2a96e99dcaf344](evidence/38ca1e2a96e99dcaf344.json) | Judge · patched · custom · \_\_tests\_\_/omnibox.test.js | 1 | 0 | completed · 1186 ms |
| [a392358996bcf7cdbf89](evidence/a392358996bcf7cdbf89.json) | Judge · patched · custom · \_\_tests\_\_/omnibox.test.js | 2 | 0 | completed · 1130 ms |
| [ee51c8195ca106ada7bc](evidence/ee51c8195ca106ada7bc.json) | Judge · patched · custom · \_\_tests\_\_/omnibox.test.js | 1 | 0 | completed · 1103 ms |
| [43f6c4d6f25c4baa9cb7](evidence/43f6c4d6f25c4baa9cb7.json) | Judge · patched · original | 173 | 0 | completed · 1662 ms |
| [082730cb876c31c04784](evidence/082730cb876c31c04784.json) | Judge · patched · seeded · \_\_tests\_\_/omnibox.test.js · 2972814249 | 4 | 0 | completed · 1153 ms |
| [6c2335a34416ebd105da](evidence/6c2335a34416ebd105da.json) | Hunter · target · seeded · \_\_tests\_\_/browserAction.test.js · 3501069669 | 14 | 1 | completed · 1148 ms |
| [e71c3e66fdfafbbaef51](evidence/e71c3e66fdfafbbaef51.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1118 ms |
| [f14fce562e4946ae7aee](evidence/f14fce562e4946ae7aee.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 12 | 0 | completed · 1128 ms |
| [8266af9edb86378fcf28](evidence/8266af9edb86378fcf28.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 3 | 1 | completed · 1132 ms |
| [58b4a9400b6c97bd4d72](evidence/58b4a9400b6c97bd4d72.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1108 ms |
| [ca195edf95b5e39a6580](evidence/ca195edf95b5e39a6580.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1117 ms |
| [d7a059a26f33e5fc1d74](evidence/d7a059a26f33e5fc1d74.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 1 | completed · 1134 ms |
| [b03e2e514bf93b697cec](evidence/b03e2e514bf93b697cec.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1121 ms |
| [1af49a42c51d17a48756](evidence/1af49a42c51d17a48756.json) | Investigator · target · custom · \_\_tests\_\_/browserAction.test.js | 1 | 1 | completed · 1111 ms |
| [8a56ede412cc1e7b9ed5](evidence/8a56ede412cc1e7b9ed5.json) | Judge · target · seeded · \_\_tests\_\_/browserAction.test.js · 3300889193 | 13 | 2 | completed · 1153 ms |
| [d2ac771e5cd8dda13949](evidence/d2ac771e5cd8dda13949.json) | Judge · patched · custom · \_\_tests\_\_/browserAction.test.js | 2 | 0 | completed · 1196 ms |
| [9ba3afdc05e709d9451b](evidence/9ba3afdc05e709d9451b.json) | Judge · patched · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1145 ms |
| [91b239bfd5e77e1fa5c2](evidence/91b239bfd5e77e1fa5c2.json) | Judge · patched · custom · \_\_tests\_\_/browserAction.test.js | 1 | 0 | completed · 1141 ms |
| [7dacd3e23520eb529a5a](evidence/7dacd3e23520eb529a5a.json) | Judge · patched · original | 173 | 0 | completed · 1623 ms |
| [031c84482e4565cb2793](evidence/031c84482e4565cb2793.json) | Judge · patched · seeded · \_\_tests\_\_/browserAction.test.js · 3300889193 | 13 | 2 | completed · 1129 ms |
| [454bc173fb09b265e3cf](evidence/454bc173fb09b265e3cf.json) | Hunter · target · seeded · \_\_tests\_\_/commands.test.js · 1576491364 | 2 | 1 | completed · 1126 ms |
| [35feda6f62e9b2eb824f](evidence/35feda6f62e9b2eb824f.json) | Hunter · target · seeded · \_\_tests\_\_/downloads.test.js · 3954854659 | 18 | 4 | completed · 1189 ms |
| [cba812a3b82091e6477b](evidence/cba812a3b82091e6477b.json) | Hunter · target · seeded · \_\_tests\_\_/geckoProfiler.test.js · 3264074260 | 12 | 3 | completed · 1420 ms |
| [751169a4fec96f028641](evidence/751169a4fec96f028641.json) | Hunter · target · seeded · \_\_tests\_\_/i18n.test.js · 2756991519 | 2 | 0 | completed · 1130 ms |
| [a40819705bd393db961f](evidence/a40819705bd393db961f.json) | Hunter · target · seeded · \_\_tests\_\_/notifications.test.js · 3637992280 | 13 | 2 | completed · 1250 ms |
| [905b9d80fa978f99ec4a](evidence/905b9d80fa978f99ec4a.json) | Hunter · target · seeded · \_\_tests\_\_/omnibox.test.js · 821028609 | 3 | 1 | completed · 1511 ms |
| [88b3413fec7d5dce10ab](evidence/88b3413fec7d5dce10ab.json) | Hunter · target · seeded · \_\_tests\_\_/permissions.test.js · 2153509256 | 6 | 0 | completed · 1153 ms |
| [8619dc62c1f95d9bf620](evidence/8619dc62c1f95d9bf620.json) | Hunter · target · seeded · \_\_tests\_\_/runtime.test.js · 1911580418 | 20 | 0 | completed · 1150 ms |
| [6d10b212739fa3a56d23](evidence/6d10b212739fa3a56d23.json) | Hunter · target · seeded · \_\_tests\_\_/setup.test.js · 14654730 | 4 | 0 | completed · 1271 ms |
| [270f15df7e10365a72d3](evidence/270f15df7e10365a72d3.json) | Hunter · target · seeded · \_\_tests\_\_/storage.test.js · 495526054 | 28 | 17 | completed · 1396 ms |
| [80094abb57d9ed20bb88](evidence/80094abb57d9ed20bb88.json) | Hunter · target · seeded · \_\_tests\_\_/tabs.test.js · 844433730 | 16 | 3 | completed · 1437 ms |
| [d73d0a8b8ce59047a9f7](evidence/d73d0a8b8ce59047a9f7.json) | Hunter · target · seeded · 484293588 | 145 | 28 | completed · 1792 ms |
| [1ed9e3e877de1910d280](evidence/1ed9e3e877de1910d280.json) | Hunter · target · seeded · \_\_tests\_\_/browserAction.test.js · 2105754373 | 12 | 3 | completed · 1174 ms |
| [0c2d04dde7272fc263a7](evidence/0c2d04dde7272fc263a7.json) | Hunter · target · seeded · \_\_tests\_\_/commands.test.js · 383208868 | 2 | 1 | completed · 1228 ms |
| [299f7d67caa6e47c625b](evidence/299f7d67caa6e47c625b.json) | Hunter · target · seeded · \_\_tests\_\_/downloads.test.js · 1631334939 | 0 | 0 | completed · 1358 ms |
| [3969665bb7aa500d75a7](evidence/3969665bb7aa500d75a7.json) | Hunter · target · seeded · \_\_tests\_\_/geckoProfiler.test.js · 922269862 | 0 | 0 | completed · 1251 ms |
| [0091d93b6dae45f39814](evidence/0091d93b6dae45f39814.json) | Hunter · target · seeded · \_\_tests\_\_/i18n.test.js · 4140247878 | 0 | 0 | completed · 1249 ms |
| [06f0211bfb38dd89cec9](evidence/06f0211bfb38dd89cec9.json) | Hunter · target · seeded · \_\_tests\_\_/notifications.test.js · 2012864557 | 0 | 0 | completed · 1192 ms |
| [e3510dc790f7e1d26a5c](evidence/e3510dc790f7e1d26a5c.json) | Hunter · target · seeded · \_\_tests\_\_/omnibox.test.js · 1440890015 | 0 | 0 | completed · 1161 ms |
| [f11038809a25b2c529e4](evidence/f11038809a25b2c529e4.json) | Hunter · target · seeded · \_\_tests\_\_/permissions.test.js · 2726817133 | 0 | 0 | completed · 1368 ms |
| [ba25861112cd0e1c1925](evidence/ba25861112cd0e1c1925.json) | Hunter · target · seeded · \_\_tests\_\_/runtime.test.js · 3274636522 | 0 | 0 | completed · 1309 ms |
| [1a809974b7f8a10df0a4](evidence/1a809974b7f8a10df0a4.json) | Hunter · target · seeded · \_\_tests\_\_/setup.test.js · 1291294695 | 0 | 0 | completed · 1164 ms |
| [a3e847a8df9e47d832d0](evidence/a3e847a8df9e47d832d0.json) | Hunter · target · seeded · \_\_tests\_\_/storage.test.js · 348247080 | 0 | 0 | completed · 1325 ms |
| [026ae15f17baa4001d7d](evidence/026ae15f17baa4001d7d.json) | Hunter · target · seeded · \_\_tests\_\_/tabs.test.js · 2827163304 | 0 | 0 | completed · 1182 ms |
| [60aecf1b7f753ae63302](evidence/60aecf1b7f753ae63302.json) | Hunter · target · seeded · \_\_tests\_\_/webNavigation.test.js · 3862304577 | 0 | 0 | timeout · 504 ms |
