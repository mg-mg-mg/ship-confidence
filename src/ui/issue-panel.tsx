import ForgeReconciler from '@forge/react';
import { invoke, view } from '@forge/bridge';
import { z } from 'zod';
import { IssuePanelContextSchema } from '../shared/contracts';
import { ReleaseConfidenceScreen } from './release-confidence-screen';

const IssuePanelViewContextSchema = z
  .object({
    extension: z.object({
      issue: z.object({ key: IssuePanelContextSchema.shape.issueKey }),
    }),
  })
  .loose();

async function loadIssueConfidence(): Promise<unknown> {
  const context = IssuePanelViewContextSchema.safeParse(await view.getContext());
  if (!context.success) {
    throw new Error('This panel cannot read the issue key from its context.');
  }
  return await invoke('getReleaseConfidenceForIssue', { issueKey: context.data.extension.issue.key });
}

ForgeReconciler.render(<ReleaseConfidenceScreen load={loadIssueConfidence} />);
