// Who is working on what, read from the public GitHub API without signing in.
// Every string returned is untrusted: show it as text, never as HTML.
const STALE_MS = 48 * 3600 * 1000;
const TTL_MS = 60 * 1000;
const NAME = /^[A-Za-z0-9._-]+$/;
const LOGIN = /^[A-Za-z0-9-]{1,39}(\[bot\])?$/;

const text = (value, max = 300) =>
  String(value ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, max);
const link = (url) => (typeof url === 'string' && url.startsWith('https://github.com/') ? url : '');
const person = (user) => (LOGIN.test(user?.login ?? '') ? user.login : '');
const avatar = (login) => (/^[A-Za-z0-9-]+$/.test(login) ? `https://github.com/${login}.png?size=64` : '');
const latest = (dates) => dates.filter(Boolean).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? '';

const read = (key) => {
  try { return JSON.parse(globalThis.sessionStorage.getItem(key)); } catch { return null; }
};
const write = (key, value) => {
  try { globalThis.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* no storage */ }
};

function parseCheckout(issue) {
  let block = {};
  try {
    block = JSON.parse(/```json\s*(\{[\s\S]*?\})\s*```/.exec(issue.body ?? '')?.[1] ?? '{}') ?? {};
  } catch { /* hand-edited issue: fall back to the title */ }
  const title = /^\[check-out\]\s*([^:]+):\s*(.*)/.exec(issue.title ?? '');
  return {
    number: issue.number,
    area: text(block.area || title?.[1], 100),
    what: text(title ? title[2] : issue.title),
    person: person(issue.assignees?.[0] ?? issue.user),
    since: text(issue.created_at, 40),
    branch: text(block.branch, 200),
    agent: text(block.agent, 60),
    issueUrl: link(issue.html_url),
  };
}

/**
 * @returns {Promise<{checkouts: object[], pulls: object[], recent: object[],
 *                    error: string|null, rateLimited: boolean}>}
 */
export async function loadTeam({ owner, repo, fetchImpl = fetch, now = new Date() }) {
  const empty = { checkouts: [], pulls: [], recent: [], error: null, rateLimited: false };
  if (!NAME.test(owner ?? '') || !NAME.test(repo ?? '')) return { ...empty, error: 'Invalid project name.' };
  const key = `aria-team:${owner}/${repo}`;
  const cached = read(key);
  if (cached && now.getTime() - cached.at < TTL_MS) return cached.data;

  const get = async (path) => {
    const response = await fetchImpl(`https://api.github.com/repos/${owner}/${repo}${path}`,
      { headers: { Accept: 'application/vnd.github+json' } });
    if (response.ok) return response.json();
    const { status, headers } = response;
    const limited = status === 429 || (status === 403
      && (headers?.get('x-ratelimit-remaining') === '0' || !!headers?.get('retry-after')));
    throw Object.assign(new Error('GitHub request failed'), { status, limited });
  };

  try {
    const [issues, pulls, commits, branches] = await Promise.all([
      get('/issues?labels=check-out&state=open&per_page=100'),
      get('/pulls?state=open&per_page=100'),
      get('/commits?sha=main&per_page=10').catch((e) => {
        if (e.status === 409) return []; // empty repository
        throw e;
      }),
      get('/branches?per_page=100'),
    ]);
    const open = issues.filter((i) => !i.pull_request);
    const comments = open.some((i) => i.comments > 0)
      ? await get('/issues/comments?sort=created&direction=desc&per_page=100') : [];
    const tips = new Map(branches.map((b) => [b.name, b.commit?.sha]));

    // A commit date never changes, so each is asked for only once.
    const tipDate = async (branch) => {
      const sha = tips.get(branch);
      if (!/^[0-9a-f]{40}$/.test(sha ?? '')) return '';
      let date = read(`aria-team:sha:${sha}`);
      if (!date) {
        date = (await get(`/commits/${sha}`)).commit?.committer?.date;
        write(`aria-team:sha:${sha}`, date);
      }
      return date;
    };

    const checkouts = await Promise.all(open.map(async (issue) => {
      const co = parseCheckout(issue);
      const said = comments
        .filter((c) => c.issue_url?.endsWith(`/issues/${co.number}`)
          && person(c.user).toLowerCase() === co.person.toLowerCase())
        .map((c) => c.created_at);
      const lastActivity = latest([co.since, ...said, await tipDate(co.branch)]);
      const waiting = pulls.some((p) => p.head?.ref === co.branch && person(p.user) === co.person);
      const { number, ...rest } = co;
      return {
        ...rest,
        avatar: avatar(co.person),
        lastActivity,
        stale: !waiting && now.getTime() - Date.parse(lastActivity) > STALE_MS,
      };
    }));

    const here = `${owner}/${repo}`.toLowerCase();
    const data = {
      ...empty,
      checkouts: checkouts.filter((c) => c.area),
      pulls: pulls.map((p) => ({
        number: Number(p.number),
        title: text(p.title),
        person: person(p.user),
        url: link(p.html_url),
        // Previews are only published for branches of this repository, not for forks.
        previewUrl: p.head?.repo?.full_name?.toLowerCase() === here
          ? `https://${owner.toLowerCase()}.github.io/${repo}/pr/${Number(p.number)}/` : '',
        draft: !!p.draft,
        updated: text(p.updated_at, 40),
      })),
      recent: commits.slice(0, 10).map((c) => ({
        message: text(c.commit?.message?.split('\n')[0]),
        person: person(c.author) || text(c.commit?.author?.name, 80),
        when: text(c.commit?.committer?.date, 40),
        url: link(c.html_url),
      })),
    };
    write(key, { at: now.getTime(), data });
    return data;
  } catch (e) {
    let error = 'Could not reach GitHub. Please try again later.';
    if (e.status === 404) error = 'The project is not on GitHub yet, or it is private.';
    if (e.limited) error = 'GitHub’s hourly limit for visitors is used up. Please try again later.';
    // Older information is better than none.
    return { ...(cached?.data ?? empty), error, rateLimited: !!e.limited };
  }
}
