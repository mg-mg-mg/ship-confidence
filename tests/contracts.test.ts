import { describe, expect, it } from 'vitest';
import {
  FindOwnerInputSchema,
  GetReleaseRiskInputSchema,
  MCP_TOOLS,
  RiskLevelSchema,
  ToolErrorSchema,
  TraceDecisionInputSchema,
} from '../src/shared/contracts';

describe('GetReleaseRiskInputSchema', () => {
  it('applies the documented default', () => {
    const parsed = GetReleaseRiskInputSchema.parse({ projectKey: 'SHIP', versionName: '2.4.0' });
    expect(parsed.includeDoneIssues).toBe(false);
  });

  it('rejects a lowercase project key', () => {
    expect(GetReleaseRiskInputSchema.safeParse({ projectKey: 'ship', versionName: '2.4.0' }).success).toBe(false);
  });

  it('rejects unknown fields instead of silently dropping them', () => {
    const result = GetReleaseRiskInputSchema.safeParse({ projectKey: 'SHIP', versionName: '2.4.0', jql: '*' });
    expect(result.success).toBe(false);
  });
});

describe('TraceDecisionInputSchema', () => {
  it('turns a comma-separated space list into an array', () => {
    const parsed = TraceDecisionInputSchema.parse({ topic: 'rollback policy', spaceKeys: 'ENG, OPS ,' });
    expect(parsed.spaceKeys).toEqual(['ENG', 'OPS']);
    expect(parsed.maxPages).toBe(5);
  });

  it('defaults to every space when spaceKeys is omitted', () => {
    const parsed = TraceDecisionInputSchema.parse({ topic: 'rollback policy' });
    expect(parsed.spaceKeys).toEqual([]);
  });
});

describe('FindOwnerInputSchema', () => {
  it('defaults maxCandidates to 3 and rejects 6', () => {
    expect(FindOwnerInputSchema.parse({ area: 'billing' }).maxCandidates).toBe(3);
    expect(FindOwnerInputSchema.safeParse({ area: 'billing', maxCandidates: 6 }).success).toBe(false);
  });
});

describe('tool contracts', () => {
  it('exposes exactly the three documented MCP tools with unique keys', () => {
    const keys = MCP_TOOLS.map((tool) => tool.key);
    expect(keys).toEqual(['get-release-risk', 'trace-decision', 'find-owner']);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps tool descriptions long enough for an agent to choose correctly', () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('enums', () => {
  it('covers every risk level the UI can render', () => {
    expect(RiskLevelSchema.options).toEqual(['low', 'medium', 'high', 'critical']);
  });

  it('rejects an error code outside the taxonomy', () => {
    expect(ToolErrorSchema.safeParse({ code: 'boom', message: 'x', retryable: false }).success).toBe(false);
  });
});
