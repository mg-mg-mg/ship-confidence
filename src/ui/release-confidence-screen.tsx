import { Heading, Link, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { useEffect, useState, type ReactElement } from 'react';
import { ReleaseConfidenceSchema, type OwnershipResult, type ReleaseConfidence } from '../shared/contracts';
import { ReleaseRiskView } from './release-risk-view';

function DecisionEvidence({ result }: { readonly result: ReleaseConfidence['decisionEvidence'] }): ReactElement {
  return (
    <Stack space="space.100">
      <Heading size="small">Decision evidence</Heading>
      {result.status === 'error' ? (
        <SectionMessage appearance="warning" title="Could not load decision evidence">
          <Text>{result.error.message}</Text>
        </SectionMessage>
      ) : result.report.decisions.length === 0 ? (
        <Text>No related Confluence decision pages were found.</Text>
      ) : (
        result.report.decisions.map((decision) => (
          <Stack key={decision.pageId} space="space.025">
            <Text weight="bold">
              <Link href={decision.url} openNewTab>{decision.title}</Link>
            </Text>
            {decision.quote.length > 0 ? (
              <Text>{`“${decision.quote}”`}</Text>
            ) : (
              <Text size="small">No decision sentence could be quoted from this page; open it to read the decision.</Text>
            )}
            <Text size="small">{`Space ${decision.spaceKey} · Last updated ${decision.lastUpdated} · Relevance ${Math.round(decision.relevance * 100)}%`}</Text>
          </Stack>
        ))
      )}
    </Stack>
  );
}

function OwnerArea({ area, result }: { readonly area: string; readonly result: OwnershipResult }): ReactElement {
  if (result.status === 'error') {
    return (
      <Stack space="space.050">
        <Heading size="xsmall">{area}</Heading>
        <SectionMessage appearance="warning" title="Could not load recommendations">
          <Text>{result.error.message}</Text>
        </SectionMessage>
      </Stack>
    );
  }

  const { candidates } = result.report;
  const hasJiraEvidence = candidates.some((candidate) => candidate.evidence.some((item) => item.kind === 'jira-issue'));

  return (
    <Stack space="space.075">
      <Heading size="xsmall">{area}</Heading>
      {hasJiraEvidence ? <Text size="small">Recommendations use Jira issue activity. Git history is unavailable.</Text> : null}
      {candidates.length === 0 ? (
        <Text>No owner recommendations were found for this area.</Text>
      ) : (
        candidates.map((candidate) => (
          <Stack key={candidate.accountId ?? `name:${candidate.displayName}`} space="space.025">
            <Text weight="bold">{candidate.displayName}</Text>
            <Text size="small">{`Ownership score ${Math.round(candidate.score * 100)}% · ${candidate.commits} commits · ${candidate.pullRequests} PRs · Last active ${candidate.lastActiveAt ?? 'unavailable'}`}</Text>
            {candidate.evidence.map((item) => (
              <Text size="small" key={`${item.kind}-${item.id}`}>
                <Link href={item.url} openNewTab>{item.title}</Link>
              </Text>
            ))}
          </Stack>
        ))
      )}
    </Stack>
  );
}

function OwnerRecommendations({ result }: { readonly result: ReleaseConfidence['ownerRecommendations'] }): ReactElement {
  return (
    <Stack space="space.100">
      <Heading size="small">Owner recommendations</Heading>
      {result.status === 'error' ? (
        <SectionMessage appearance="warning" title="Could not load owner recommendations">
          <Text>{result.error.message}</Text>
        </SectionMessage>
      ) : result.areas.length === 0 ? (
        <Text>No owner areas were identified for this release.</Text>
      ) : (
        result.areas.map(({ area, result: areaResult }) => <OwnerArea key={area} area={area} result={areaResult} />)
      )}
    </Stack>
  );
}

export function ReleaseConfidenceScreen({ load }: { readonly load: () => Promise<unknown> }): ReactElement {
  const [state, setState] = useState<ReleaseConfidence | Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadReport(): Promise<void> {
      try {
        const result = ReleaseConfidenceSchema.safeParse(await load());
        if (!result.success) {
          throw new Error('The release confidence report has an unexpected format.');
        }
        if (!cancelled) {
          setState(result.data);
        }
      } catch (error) {
        if (!cancelled) {
          setState(error instanceof Error ? error : new Error('An unexpected error occurred.'));
        }
      }
    }

    void loadReport();
    return (): void => {
      cancelled = true;
    };
  }, [load]);

  if (state === null) {
    return (
      <SectionMessage appearance="information" title="Loading release confidence">
        <Spinner />
      </SectionMessage>
    );
  }

  if (state instanceof Error) {
    return (
      <SectionMessage appearance="error" title="Ship Confidence could not load">
        <Text>{state.message}</Text>
      </SectionMessage>
    );
  }

  return (
    <Stack space="space.200">
      <ReleaseRiskView report={state.risk} />
      <DecisionEvidence result={state.decisionEvidence} />
      <OwnerRecommendations result={state.ownerRecommendations} />
    </Stack>
  );
}
