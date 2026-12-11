export function parseHttpUrl(value: string | null | undefined): URL | null {
  const url = URL.parse(value ?? '');
  return url?.protocol === 'https:' || url?.protocol === 'http:' ? url : null;
}

export function isAtlassianApiGateway(url: URL): boolean {
  return url.hostname.replace(/\.$/u, '') === 'api.atlassian.com';
}

export function jiraIssueUrl(key: string, self: string | null | undefined, siteBaseUrl: string): string {
  const selfUrl = parseHttpUrl(self);
  const restIndex = selfUrl?.pathname.indexOf('/rest/') ?? -1;
  const base =
    selfUrl === null || isAtlassianApiGateway(selfUrl) || restIndex === -1
      ? siteBaseUrl
      : `${selfUrl.origin}${selfUrl.pathname.slice(0, restIndex)}`;
  return `${base.replace(/\/+$/u, '')}/browse/${key}`;
}
