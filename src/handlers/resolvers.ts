import { z } from 'zod';
import { loadConfig } from '../config';
import { IssuePanelContextSchema, MacroContextSchema, type PanelReport } from '../shared/contracts';
import { getReleaseRisk } from '../tools/get-release-risk';
import { parseOrError } from '../tools/validation';
import { releaseRiskDeps } from './deps';

/** Forge Bridge calls arrive as `{ payload, context }`; only `payload` is ours to trust. */
const BridgeRequestSchema = z.object({ payload: z.unknown() }).loose();

function projectKeyOf(issueKey: string): string | null {
  const index = issueKey.indexOf('-');
  return index <= 0 ? null : issueKey.slice(0, index);
}

export async function handlePanelRequest(request: unknown): Promise<PanelReport> {
  const bridge = parseOrError(BridgeRequestSchema, request);
  if (!bridge.ok) {
    return { status: 'error', error: bridge.error };
  }
  const context = parseOrError(IssuePanelContextSchema, bridge.value.payload);
  if (!context.ok) {
    return { status: 'error', error: context.error };
  }
  const projectKey = projectKeyOf(context.value.issueKey);
  if (projectKey === null) {
    return {
      status: 'error',
      error: {
        code: 'invalid-input',
        message: `Issue key "${context.value.issueKey}" has no project prefix`,
        retryable: false,
      },
    };
  }

  const deps = releaseRiskDeps();
  try {
    const versionName = context.value.versionName ?? (await deps.jira.findUnreleasedVersion(projectKey));
    if (versionName === null) {
      return {
        status: 'error',
        error: { code: 'not-found', message: `Project ${projectKey} has no unreleased version`, retryable: false },
      };
    }
    return await getReleaseRisk({ projectKey, versionName }, deps);
  } catch (error) {
    return {
      status: 'error',
      error: {
        code: 'upstream-failure',
        message: error instanceof Error ? error.message : 'Unknown failure',
        retryable: false,
      },
    };
  }
}

export async function handleMacroRequest(request: unknown): Promise<PanelReport> {
  const bridge = parseOrError(BridgeRequestSchema, request);
  if (!bridge.ok) {
    return { status: 'error', error: bridge.error };
  }
  const context = parseOrError(MacroContextSchema, bridge.value.payload ?? {});
  if (!context.ok) {
    return { status: 'error', error: context.error };
  }

  const appConfig = loadConfig();
  const deps = releaseRiskDeps();
  const projectKey = context.value.projectKey ?? appConfig.projectKey;
  try {
    const versionName = context.value.versionName ?? (await deps.jira.findUnreleasedVersion(projectKey));
    if (versionName === null) {
      return {
        status: 'error',
        error: { code: 'not-found', message: `Project ${projectKey} has no unreleased version`, retryable: false },
      };
    }
    return await getReleaseRisk({ projectKey, versionName }, deps);
  } catch (error) {
    return {
      status: 'error',
      error: {
        code: 'upstream-failure',
        message: error instanceof Error ? error.message : 'Unknown failure',
        retryable: false,
      },
    };
  }
}
