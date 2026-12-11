import ForgeReconciler, { SectionMessage, Spinner, Text } from '@forge/react';
import { invoke, view } from '@forge/bridge';
import { useEffect, useState, type ReactElement } from 'react';
import { z } from 'zod';
import { PanelReportSchema } from '../shared/contracts';
import { ReleaseRiskView } from './release-risk-view';

const MacroContextSchema = z
  .object({
    extension: z.object({
      config: z
        .object({
          projectKey: z.string().min(1).optional(),
          versionName: z.string().min(1).optional(),
        })
        .loose()
        .optional(),
    }),
  })
  .loose();

type LoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly report: z.output<typeof PanelReportSchema> }
  | { readonly status: 'failed'; readonly message: string };

function ReleaseRiskMacro(): ReactElement {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      try {
        const context = await view.getContext();
        const parsedContext = MacroContextSchema.safeParse(context);
        if (!parsedContext.success) {
          if (!cancelled) {
            setState({ status: 'failed', message: 'This macro cannot read its configuration from the page context.' });
          }
          return;
        }
        const response: unknown = await invoke('getReleaseRiskForMacro', parsedContext.data.extension.config ?? {});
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

ForgeReconciler.render(<ReleaseRiskMacro />);
