import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';

const SITE = 'https://ship-confidence-eval.atlassian.net';
const OVERRIDE = 'https://configured.atlassian.net';
const PLACEHOLDER = 'https://example.atlassian.net';

describe('Atlassian site URL configuration', () => {
  it.each([
    { configured: OVERRIDE, context: SITE, expected: OVERRIDE },
    { configured: undefined, context: SITE, expected: SITE },
    { configured: `${PLACEHOLDER}/`, context: SITE, expected: SITE },
    { configured: OVERRIDE, context: undefined, expected: OVERRIDE },
    { configured: undefined, context: 'https://api.atlassian.com/ex/jira/abc', expected: PLACEHOLDER },
    { configured: undefined, context: undefined, expected: PLACEHOLDER },
  ])('resolves $configured and $context to $expected', ({ configured, context, expected }) => {
    expect(loadConfig({ SHIP_CONFIDENCE_SITE_URL: configured }, context).siteUrl).toBe(expected);
  });
});
