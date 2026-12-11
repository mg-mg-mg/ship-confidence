import ForgeReconciler, { SectionMessage, Spinner, Text } from '@forge/react';
import { invoke, view } from '@forge/bridge';
import { useEffect, useState, type ReactElement } from 'react';
import { z } from 'zod';
import { PanelReportSchema } from '../shared/contracts';
import { ReleaseRiskView } from './release-risk-view';

const IssuePanelContextSchema = z
  .object({
    extension: z.object({
      issue: z.object({ key: z.string().min(1) }),
    }),
  })
  .loose();

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly report: z.output<typeof PanelReportSchema> }
  | { readonly status: 'failed'; readonly message: string };

function IssuePanel(): ReactElement {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      try {
        const context = await view.getContext();
        const parsedContext = IssuePanelContextSchema.safeParse(context);
        if (!parsedContext.success) {
          if (!cancelled) {
            setState({ status: 'failed', message: 'This panel cannot read the issue key from its context.' });
          }
          return;
        }
        const response: unknown = await invoke('getReleaseRiskForIssue', {
          issueKey: parsedContext.data.extension.issue.key,
        });
        const report = PanelReportSchema.safeParse(response);
        if (!report.success) {
          if (!cancelled) {
            setState({ status: 'failed', message: 'The resolver returned a report that breaks the shared contract.' });
          }
          return;
        }
        if (!cancelled) {
          setState({ status: 'ready', report: report.data });
        }
      } catch (error) {
        if (!cancelled) {
          setState({ status: 'failed', message: error instanceof Error ? error.message : 'Unknown failure' });
        }
      }
    };

    void load();
    return (): void => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return <Spinner size="large" />;
  }
  if (state.status === 'failed') {
    return (
      <SectionMessage appearance="error" title="Ship Confidence could not load">
        <Text>{state.message}</Text>
      </SectionMessage>
    );
  }
  return <ReleaseRiskView report={state.report} />;
}

ForgeReconciler.render(<IssuePanel />);
