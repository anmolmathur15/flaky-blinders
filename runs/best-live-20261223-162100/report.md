# Flaky Blinders morning report

**completed** · 0h 10m 0s · run best-live-20261223-162100
Started 2026-12-23T16:21:04.797Z · deadline 2026-12-23T16:31:04.797Z · [event log](events.jsonl)

Target revision `cdf594aae40d1cb7b26638ec5a2608ebf65e27db` · Jest 26.6.3
Lockfile fingerprint `f13e7bd09cb6de89b350231e94ae5c80295b25f14d49169495336778ad71eec9`

## Review queue

- 1 patches ready for human review.
- 0 actively investigated cases still open.
- 57 mixed outcomes awaiting isolated reproduction.

### browser.commands getAll

**ready for human review** · All five Jest checks and the SonarQube quality gate passed. Review assertion intent before merging.
A preceding test induces the observed failing outcome.
[Test source](https://github.com/anmolmathur15/jest-webextension-mock/blob/cdf594aae40d1cb7b26638ec5a2608ebf65e27db/__tests__/commands.test.js)

| Reproduction | Exact executed order | Evidence |
| --- | --- | --- |
| Passing control | \_\_tests\_\_/commands.test.js::browser.commands getAll | [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json) |
| Failure | \_\_tests\_\_/commands.test.js::browser.commands getAll promise → \_\_tests\_\_/commands.test.js::browser.commands getAll | [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json) |
| Isolated | \_\_tests\_\_/commands.test.js::browser.commands getAll | [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json) |

Failure · Error: expect(jest.fn()).toHaveBeenCalledTimes(expected) Expected number of calls: 1 Received number of calls: 2 at Object.&lt;anonymous&gt; (&lt;target&gt;/\_\_tests\_\_/commands.test.js:6:37) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:45:12 at new Promise (&lt;anonymous&gt;) at mapper (&lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:28:19) at &lt;target&gt;/node\_modules/jest-jasmine2/build/queueRunner.js:75:41

- Attempt 1 · **ready for human review** · All five Jest checks and the SonarQube quality gate passed. Review assertion intent before merging.
  - [Review diff](evidence/8d11bb5e70a624cda57e-repair-1.diff)
  - Before and after evidence · [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json), [3b87fa6fe5b688439560](evidence/3b87fa6fe5b688439560.json), [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json), [e0d9d6cbb7970a774586](evidence/e0d9d6cbb7970a774586.json), [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json), [4e01cb5fd325a4fb94ce](evidence/4e01cb5fd325a4fb94ce.json), [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json), [a705f8495ac74cc912a8](evidence/a705f8495ac74cc912a8.json), [bbbb3293388f04c9fe9c](evidence/bbbb3293388f04c9fe9c.json), [4b24b8b14563a146298a](evidence/4b24b8b14563a146298a.json)
  - SonarQube gate OK, 0 unresolved PR issues
  - [Review draft pull request](https://github.com/anmolmathur15/jest-webextension-mock/pull/2)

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
- browser.browserAction getBadgeBackgroundColor · \_\_tests\_\_/browserAction.test.js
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
- chrome.omnibox.onInputChanged.addListener · \_\_tests\_\_/omnibox.test.js

## Totals

- Distinct tests: 173 unique executed test IDs.
- Executions: 1537 passed or failed outcomes across 53 experiment records.
- Inconsistent tests: 58 cases on the pinned original revision.
- Confirmed order dependencies: 1.
- Tirion attempts: 1.
- Recoveries: 0 recovery events.
- Omega model requests: 4 · token usage: unknown.

## Experiment evidence

| Experiment | Roles / order | Passed | Failed | Result |
| --- | --- | ---: | ---: | --- |
| [84ccb23f07de9f1a92e1](evidence/84ccb23f07de9f1a92e1.json) | Hunter · target · original | 173 | 0 | completed · 2814 ms |
| [bfa944e3378af9270498](evidence/bfa944e3378af9270498.json) | Hunter · target · reverse | 115 | 58 | completed · 1927 ms |
| [6e9a530cc66afaef7c1f](evidence/6e9a530cc66afaef7c1f.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1268 ms |
| [976b443ef30745f3dd4e](evidence/976b443ef30745f3dd4e.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1155 ms |
| [270f95a7956a727f5f3b](evidence/270f95a7956a727f5f3b.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 2 | 1 | completed · 1192 ms |
| [cdecd5ecbe620526b0b6](evidence/cdecd5ecbe620526b0b6.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1198 ms |
| [b8131b30a3444c679b01](evidence/b8131b30a3444c679b01.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 1 | completed · 1282 ms |
| [e5d772bb923cc86bea7f](evidence/e5d772bb923cc86bea7f.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1156 ms |
| [a58e82823b023661f4c5](evidence/a58e82823b023661f4c5.json) | Investigator · target · custom · \_\_tests\_\_/commands.test.js | 1 | 1 | completed · 1604 ms |
| [bbbb3293388f04c9fe9c](evidence/bbbb3293388f04c9fe9c.json) | Judge · target · seeded · \_\_tests\_\_/commands.test.js · 452272573 | 3 | 0 | completed · 1164 ms |
| [3b87fa6fe5b688439560](evidence/3b87fa6fe5b688439560.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 2 | 0 | completed · 1242 ms |
| [e0d9d6cbb7970a774586](evidence/e0d9d6cbb7970a774586.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1151 ms |
| [4e01cb5fd325a4fb94ce](evidence/4e01cb5fd325a4fb94ce.json) | Judge · patched · custom · \_\_tests\_\_/commands.test.js | 1 | 0 | completed · 1150 ms |
| [a705f8495ac74cc912a8](evidence/a705f8495ac74cc912a8.json) | Judge · patched · original | 173 | 0 | completed · 1815 ms |
| [4b24b8b14563a146298a](evidence/4b24b8b14563a146298a.json) | Judge · patched · seeded · \_\_tests\_\_/commands.test.js · 452272573 | 3 | 0 | completed · 1146 ms |
| [add77e8eaf36a95cba35](evidence/add77e8eaf36a95cba35.json) | Hunter · target · seeded | 139 | 34 | completed · 2279 ms |
| [6c2335a34416ebd105da](evidence/6c2335a34416ebd105da.json) | Hunter · target · seeded · \_\_tests\_\_/browserAction.test.js · 3501069669 | 14 | 1 | completed · 1690 ms |
| [454bc173fb09b265e3cf](evidence/454bc173fb09b265e3cf.json) | Hunter · target · seeded · \_\_tests\_\_/commands.test.js · 1576491364 | 2 | 1 | completed · 1855 ms |
| [35feda6f62e9b2eb824f](evidence/35feda6f62e9b2eb824f.json) | Hunter · target · seeded · \_\_tests\_\_/downloads.test.js · 3954854659 | 18 | 4 | completed · 1657 ms |
| [cba812a3b82091e6477b](evidence/cba812a3b82091e6477b.json) | Hunter · target · seeded · \_\_tests\_\_/geckoProfiler.test.js · 3264074260 | 12 | 3 | completed · 1794 ms |
| [751169a4fec96f028641](evidence/751169a4fec96f028641.json) | Hunter · target · seeded · \_\_tests\_\_/i18n.test.js · 2756991519 | 2 | 0 | completed · 1952 ms |
| [a40819705bd393db961f](evidence/a40819705bd393db961f.json) | Hunter · target · seeded · \_\_tests\_\_/notifications.test.js · 3637992280 | 13 | 2 | completed · 1738 ms |
| [905b9d80fa978f99ec4a](evidence/905b9d80fa978f99ec4a.json) | Hunter · target · seeded · \_\_tests\_\_/omnibox.test.js · 821028609 | 3 | 1 | completed · 1637 ms |
| [88b3413fec7d5dce10ab](evidence/88b3413fec7d5dce10ab.json) | Hunter · target · seeded · \_\_tests\_\_/permissions.test.js · 2153509256 | 6 | 0 | completed · 1736 ms |
| [8619dc62c1f95d9bf620](evidence/8619dc62c1f95d9bf620.json) | Hunter · target · seeded · \_\_tests\_\_/runtime.test.js · 1911580418 | 20 | 0 | completed · 1778 ms |
| [6d10b212739fa3a56d23](evidence/6d10b212739fa3a56d23.json) | Hunter · target · seeded · \_\_tests\_\_/setup.test.js · 14654730 | 4 | 0 | completed · 1847 ms |
| [270f15df7e10365a72d3](evidence/270f15df7e10365a72d3.json) | Hunter · target · seeded · \_\_tests\_\_/storage.test.js · 495526054 | 28 | 17 | completed · 1862 ms |
| [80094abb57d9ed20bb88](evidence/80094abb57d9ed20bb88.json) | Hunter · target · seeded · \_\_tests\_\_/tabs.test.js · 844433730 | 16 | 3 | completed · 1835 ms |
| [d73d0a8b8ce59047a9f7](evidence/d73d0a8b8ce59047a9f7.json) | Hunter · target · seeded · 484293588 | 145 | 28 | completed · 2395 ms |
| [1ed9e3e877de1910d280](evidence/1ed9e3e877de1910d280.json) | Hunter · target · seeded · \_\_tests\_\_/browserAction.test.js · 2105754373 | 12 | 3 | completed · 1547 ms |
| [0c2d04dde7272fc263a7](evidence/0c2d04dde7272fc263a7.json) | Hunter · target · seeded · \_\_tests\_\_/commands.test.js · 383208868 | 2 | 1 | completed · 1702 ms |
| [299f7d67caa6e47c625b](evidence/299f7d67caa6e47c625b.json) | Hunter · target · seeded · \_\_tests\_\_/downloads.test.js · 1631334939 | 18 | 4 | completed · 1724 ms |
| [3969665bb7aa500d75a7](evidence/3969665bb7aa500d75a7.json) | Hunter · target · seeded · \_\_tests\_\_/geckoProfiler.test.js · 922269862 | 9 | 6 | completed · 1541 ms |
| [0091d93b6dae45f39814](evidence/0091d93b6dae45f39814.json) | Hunter · target · seeded · \_\_tests\_\_/i18n.test.js · 4140247878 | 2 | 0 | completed · 1401 ms |
| [06f0211bfb38dd89cec9](evidence/06f0211bfb38dd89cec9.json) | Hunter · target · seeded · \_\_tests\_\_/notifications.test.js · 2012864557 | 14 | 1 | completed · 1403 ms |
| [e3510dc790f7e1d26a5c](evidence/e3510dc790f7e1d26a5c.json) | Hunter · target · seeded · \_\_tests\_\_/omnibox.test.js · 1440890015 | 4 | 0 | completed · 1432 ms |
| [f11038809a25b2c529e4](evidence/f11038809a25b2c529e4.json) | Hunter · target · seeded · \_\_tests\_\_/permissions.test.js · 2726817133 | 6 | 0 | completed · 1489 ms |
| [ba25861112cd0e1c1925](evidence/ba25861112cd0e1c1925.json) | Hunter · target · seeded · \_\_tests\_\_/runtime.test.js · 3274636522 | 19 | 1 | completed · 1492 ms |
| [1a809974b7f8a10df0a4](evidence/1a809974b7f8a10df0a4.json) | Hunter · target · seeded · \_\_tests\_\_/setup.test.js · 1291294695 | 4 | 0 | completed · 1735 ms |
| [a3e847a8df9e47d832d0](evidence/a3e847a8df9e47d832d0.json) | Hunter · target · seeded · \_\_tests\_\_/storage.test.js · 348247080 | 27 | 18 | completed · 1697 ms |
| [026ae15f17baa4001d7d](evidence/026ae15f17baa4001d7d.json) | Hunter · target · seeded · \_\_tests\_\_/tabs.test.js · 2827163304 | 19 | 0 | completed · 1788 ms |
| [60aecf1b7f753ae63302](evidence/60aecf1b7f753ae63302.json) | Hunter · target · seeded · \_\_tests\_\_/webNavigation.test.js · 3862304577 | 2 | 0 | completed · 1356 ms |
| [dfb76dd19662e9ee9ed3](evidence/dfb76dd19662e9ee9ed3.json) | Hunter · target · seeded · 3269976045 | 136 | 37 | completed · 2428 ms |
| [c62009fb326968349997](evidence/c62009fb326968349997.json) | Hunter · target · seeded · \_\_tests\_\_/commands.test.js · 1733045042 | 2 | 1 | completed · 1966 ms |
| [e971f403c58823d78fab](evidence/e971f403c58823d78fab.json) | Hunter · target · seeded · \_\_tests\_\_/downloads.test.js · 1090108628 | 19 | 3 | completed · 1813 ms |
| [1736452b00d276d0de9c](evidence/1736452b00d276d0de9c.json) | Hunter · target · seeded · \_\_tests\_\_/geckoProfiler.test.js · 1704909375 | 11 | 4 | completed · 2064 ms |
| [6f65b3857be51e9a9bec](evidence/6f65b3857be51e9a9bec.json) | Hunter · target · seeded · \_\_tests\_\_/i18n.test.js · 1591329742 | 2 | 0 | completed · 1429 ms |
| [7d71ef4710bdc37b1103](evidence/7d71ef4710bdc37b1103.json) | Hunter · target · seeded · \_\_tests\_\_/notifications.test.js · 548800354 | 11 | 4 | completed · 1188 ms |
| [0269ecc1865d951c7bfb](evidence/0269ecc1865d951c7bfb.json) | Hunter · target · seeded · \_\_tests\_\_/omnibox.test.js · 248927508 | 4 | 0 | completed · 1077 ms |
| [dfe3e6eb96ee3f016a97](evidence/dfe3e6eb96ee3f016a97.json) | Hunter · target · seeded · \_\_tests\_\_/permissions.test.js · 3298773069 | 6 | 0 | completed · 1121 ms |
| [1ef37aea874efcc5480d](evidence/1ef37aea874efcc5480d.json) | Hunter · target · seeded · \_\_tests\_\_/runtime.test.js · 3967396805 | 20 | 0 | completed · 1110 ms |
| [a29c95c79c9653594dde](evidence/a29c95c79c9653594dde.json) | Hunter · target · seeded · \_\_tests\_\_/setup.test.js · 3555444652 | 4 | 0 | completed · 1401 ms |
| [744b3047a0c664ec0557](evidence/744b3047a0c664ec0557.json) | Hunter · target · seeded · \_\_tests\_\_/storage.test.js · 1488396911 | 30 | 15 | completed · 1259 ms |
