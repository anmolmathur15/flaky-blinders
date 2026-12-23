import { setTimeout as delay } from 'node:timers/promises';

export interface SonarGateOptions {
  repository: string;
  projectKey: string;
  token: string;
  revision: string;
  relativeFile: string;
  content: string;
  branch: string;
  title: string;
  timeoutMs: number;
  pollMs?: number;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
}

export interface SonarGateResult {
  status: 'passed' | 'failed' | 'unavailable';
  summary: string;
  commit?: string;
  url?: string;
}

interface Ref { object: { sha: string } }
interface Repository { fork: boolean; private: boolean; full_name: string; default_branch: string }
interface Content { type: string; encoding: string; content: string; sha: string }
interface Commit { sha: string; parents: { sha: string }[]; files: { filename: string; status: string }[] }
interface Pull {
  number: number;
  html_url: string;
  state: string;
  draft: boolean;
  head: { ref: string; sha: string; repo: { full_name: string } | null };
  base: { ref: string; sha: string; repo: { full_name: string } | null };
}
interface Analysis {
  key: string;
  url: string;
  analysisDate?: string;
  commit?: { sha: string };
  status?: { qualityGateStatus: string };
}
interface Condition { status: string; metricKey: string; actualValue: string }
interface Issue { rule: string; line?: number; message: string }

const shaPattern = /^[a-f0-9]{40}$/;
const repositoryPattern = /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_][\w.-]{0,99}$/i;
const encodedPath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

class RemoteError extends Error {
  constructor(readonly status: number, host: string) {
    super(host + ' answered ' + status);
  }
}

function requester(origin: string, fetcher: typeof fetch, signal: AbortSignal, headers: HeadersInit) {
  return async <T>(path: string, options: { method?: string; body?: object } = {}): Promise<T> => {
    const url = new URL(path, origin);
    const response = await fetcher(url, {
      method: options.method ?? 'GET',
      headers: options.body ? { ...headers, 'Content-Type': 'application/json' } : headers,
      body: options.body && JSON.stringify(options.body),
      redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    });
    if (!response.ok) throw new RemoteError(response.status, url.hostname);
    return response.json() as Promise<T>;
  };
}

function candidateSummary(gate: string, count: number, conditions: Condition[], issues: Issue[]): string {
  const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, 120);
  const metrics = conditions.filter(item => item.status === 'ERROR').slice(0, 5)
    .map(item => clean(item.metricKey) + ' is ' + clean(item.actualValue));
  const details = issues.slice(0, 5).map(issue =>
    clean(issue.rule) + (issue.line === undefined ? '' : ' at line ' + issue.line) + ': ' + clean(issue.message));
  return ['SonarQube gate ' + gate + ', ' + count + ' unresolved PR issues', ...metrics, ...details].join(' · ');
}

export async function checkWithSonar(input: SonarGateOptions): Promise<SonarGateResult> {
  let commit: string | undefined;
  let url: string | undefined;
  const unavailable = (reason: string): SonarGateResult =>
    ({ status: 'unavailable', summary: 'SonarQube could not check this patch: ' + reason, commit, url });

  if (!input.token || !repositoryPattern.test(input.repository) || !shaPattern.test(input.revision) ||
      !/^[\w.:-]{1,200}$/.test(input.projectKey) ||
      !/^flaky-blinders\/[\w-]+\/[\w-]+$/.test(input.branch) ||
      !/^__tests__\/(?:[\w-]+\/)*[\w.-]+\.[cm]?[jt]sx?$/.test(input.relativeFile) ||
      !Number.isSafeInteger(input.timeoutMs) || input.timeoutMs < 1 || input.timeoutMs > 300_000 ||
      (input.pollMs !== undefined && (!Number.isSafeInteger(input.pollMs) || input.pollMs < 1))) {
    return unavailable('Missing time, credentials, or valid candidate configuration.');
  }
  const clock = AbortSignal.timeout(input.timeoutMs);
  const signal = input.signal ? AbortSignal.any([input.signal, clock]) : clock;
  const fetcher = input.fetcher ?? fetch;
  const github = requester('https://api.github.com', fetcher, signal, {
    Authorization: 'Bearer ' + input.token, Accept: 'application/vnd.github+json',
    'User-Agent': 'flaky-blinders', 'X-GitHub-Api-Version': '2022-11-28',
  });
  const sonar = requester('https://sonarcloud.io', fetcher, signal, { Accept: 'application/json' });
  const repoPath = '/repos/' + encodedPath(input.repository);
  const ref = (branch: string) => github<Ref>(repoPath + '/git/ref/heads/' + encodedPath(branch));
  const filePath = repoPath + '/contents/' + encodedPath(input.relativeFile);
  const contentAt = (revision: string) => github<Content>(filePath + '?ref=' + revision);
  const sameRepo = (name: string | undefined) => name?.toLowerCase() === input.repository.toLowerCase();

  try {
    signal.throwIfAborted();
    const repo = await github<Repository>(repoPath);
    if (!sameRepo(repo.full_name) || repo.fork !== true || repo.private !== false || !repo.default_branch) {
      return unavailable('Choose a public target fork you control.');
    }
    const base = repo.default_branch;
    if ((await ref(base)).object.sha !== input.revision) {
      return unavailable('The target fork default branch must point at the pinned test revision.');
    }

    let head: Ref;
    try {
      head = await ref(input.branch);
    } catch (error) {
      if (!(error instanceof RemoteError) || error.status !== 404) throw error;
      try {
        head = await github<Ref>(repoPath + '/git/refs', {
          method: 'POST', body: { ref: 'refs/heads/' + input.branch, sha: input.revision },
        });
      } catch (creationError) {
        if (!(creationError instanceof RemoteError) || creationError.status !== 422) throw creationError;
        head = await ref(input.branch);
      }
    }

    if (head.object.sha === input.revision) {
      const file = await contentAt(input.revision);
      if (file.type !== 'file' || file.encoding !== 'base64' || !shaPattern.test(file.sha)) {
        return unavailable('GitHub did not return an existing target test file.');
      }
      if (Buffer.from(file.content, 'base64').toString('utf8') === input.content) {
        return unavailable('The candidate makes no change to the pinned test file.');
      }
      head = await ref(input.branch);
      if (head.object.sha === input.revision) {
        try {
          const updated = await github<{ commit: { sha: string } }>(filePath, {
            method: 'PUT', body: {
              message: input.title, branch: input.branch, sha: file.sha,
              content: Buffer.from(input.content, 'utf8').toString('base64'),
            },
          });
          head = { object: { sha: updated.commit.sha } };
        } catch (updateError) {
          if (!(updateError instanceof RemoteError) || ![409, 422].includes(updateError.status)) throw updateError;
          head = await ref(input.branch);
        }
      }
    }

    commit = head.object.sha;
    if (!shaPattern.test(commit) || commit === input.revision) return unavailable('No candidate commit was created.');
    const saved = await github<Commit>(repoPath + '/commits/' + commit);
    if (saved.sha !== commit || saved.parents.length !== 1 || saved.parents[0].sha !== input.revision ||
        saved.files.length !== 1 || saved.files[0].filename !== input.relativeFile || saved.files[0].status !== 'modified') {
      return unavailable('The candidate branch contains changes outside the verified one-file patch.');
    }
    const candidate = await contentAt(commit);
    if (candidate.type !== 'file' || candidate.encoding !== 'base64' ||
        Buffer.from(candidate.content, 'base64').toString('utf8') !== input.content) {
      return unavailable('The candidate commit differs from the verified patch.');
    }

    const owner = input.repository.split('/')[0];
    const pulls = '/pulls?' + new URLSearchParams({ state: 'all', head: owner + ':' + input.branch, per_page: '100' });
    const describePull = (pull: Pull) => {
      const canonicalUrl = 'https://github.com/' + input.repository + '/pull/' + pull.number;
      return Number.isSafeInteger(pull.number) && pull.number > 0 && pull.html_url.toLowerCase() === canonicalUrl.toLowerCase()
        && pull.draft && pull.state === 'open' && sameRepo(pull.head.repo?.full_name) &&
        sameRepo(pull.base.repo?.full_name) && pull.head.ref === input.branch && pull.head.sha === commit &&
        pull.base.ref === base && pull.base.sha === input.revision;
    };
    const existing = await github<Pull[]>(repoPath + pulls);
    let pull = existing.find(describePull);
    if (!pull && existing.length) return unavailable('The candidate branch already has a closed or different pull request.');
    if (!pull) {
      try {
        pull = await github<Pull>(repoPath + '/pulls', {
          method: 'POST', body: {
            title: input.title, head: input.branch, base, draft: true,
            body: 'Tirion proposed this test repair. Flaky Blinders verified it with Jest. Review the SonarQube results before merging.',
          },
        });
      } catch (error) {
        if (!(error instanceof RemoteError) || error.status !== 422) throw error;
        pull = (await github<Pull[]>(repoPath + pulls)).find(describePull);
      }
    }
    if (!pull || !describePull(pull)) return unavailable('Could not confirm the exact candidate draft pull request.');
    url = pull.html_url;

    const project = input.projectKey;
    const pullRequest = String(pull.number);
    const listPath = '/api/project_pull_requests/list?' + new URLSearchParams({ project });
    const getAnalysis = async () => {
      const { pullRequests } = await sonar<{ pullRequests: Analysis[] }>(listPath);
      return pullRequests.find(item => item.key === pullRequest && item.url?.toLowerCase() === url?.toLowerCase()
        && item.commit?.sha === commit && item.status?.qualityGateStatus);
    };
    while (!signal.aborted) {
      const analysis = await getAnalysis();
      if (analysis) {
        const { projectStatus } = await sonar<{ projectStatus: { status: string; conditions: Condition[] } }>(
          '/api/qualitygates/project_status?' + new URLSearchParams({ projectKey: project, pullRequest }),
        );
        const findings = await sonar<{ total?: number; paging?: { total: number }; issues: Issue[] }>(
          '/api/issues/search?' + new URLSearchParams({ componentKeys: project, pullRequest, resolved: 'false', ps: '10' }),
        );
        const current = await getAnalysis();
        const currentPull = await github<Pull>(repoPath + '/pulls/' + pullRequest);
        if (!describePull(currentPull)) return unavailable('The pull request changed during analysis.');
        const gate = projectStatus.status;
        const count = findings.paging?.total ?? findings.total;
        if (current && current.analysisDate === analysis.analysisDate &&
            current.status?.qualityGateStatus === gate && analysis.status?.qualityGateStatus === gate) {
          if (!['OK', 'ERROR', 'WARN'].includes(gate) || typeof count !== 'number' ||
              !Number.isSafeInteger(count) || count < 0 || !Array.isArray(findings.issues) ||
              (count > 0 && findings.issues.length === 0)) {
            return unavailable('SonarQube did not return a usable gate and issue count.');
          }
          signal.throwIfAborted();
          return {
            status: gate === 'OK' && count === 0 ? 'passed' : 'failed', commit, url,
            summary: candidateSummary(gate, count, projectStatus.conditions ?? [], findings.issues),
          };
        }
      }
      await delay(input.pollMs ?? 5000, undefined, { signal });
    }
  } catch (error) {
    if (error instanceof RemoteError) return unavailable(error.message);
    if (!signal.aborted) return unavailable('A remote request failed or returned invalid data.');
  }
  return unavailable(input.signal?.aborted ? 'Check interrupted.' : 'Timed out waiting for the exact commit analysis.');
}
