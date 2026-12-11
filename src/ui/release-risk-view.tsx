import { Badge, Box, Heading, Link, SectionMessage, Stack, Text } from '@forge/react';
import type { ReactElement } from 'react';
import type { PanelReport, RiskLevel } from '../shared/contracts';

const LEVEL_APPEARANCE = {
  low: 'success',
  medium: 'default',
  high: 'warning',
  critical: 'danger',
} as const satisfies Record<RiskLevel, string>;

/** Presentational only: takes the validated report and draws it. */
export function ReleaseRiskView({ report }: { readonly report: PanelReport }): ReactElement {
  if (report.status === 'error') {
    return (
      <SectionMessage appearance="warning" title="No release risk report">
        <Text>{`${report.error.code}: ${report.error.message}`}</Text>
      </SectionMessage>
    );
  }

  const risk = report.report;

  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Heading size="small">{`${risk.projectKey} ${risk.versionName}`}</Heading>
        <Badge appearance={LEVEL_APPEARANCE[risk.level]}>{`${risk.score}/100 · ${risk.level.toUpperCase()}`}</Badge>
        <Text>{risk.verdict}</Text>
      </Stack>

      <Stack space="space.050">
        <Text>
          {`${risk.totals.total} issues · ${risk.totals.done} done · ${risk.totals.blocked} blocked · ${risk.totals.overdue} overdue · ${risk.totals.unassigned} unassigned`}
        </Text>
      </Stack>

      {risk.factors.length === 0 ? (
        <Text>No contributing risk factor was found in this version.</Text>
      ) : (
        <Stack space="space.100">
          {risk.factors.map((factor) => (
            <Box key={factor.code} padding="space.100">
              <Stack space="space.050">
                <Badge appearance="default">{`+${factor.contribution} · ${factor.code}`}</Badge>
                <Text>{factor.summary}</Text>
                <Stack space="space.025">
                  {factor.evidence.map((item) => (
                    <Link key={`${factor.code}-${item.id}`} href={item.url} openNewTab>
                      {item.title}
                    </Link>
                  ))}
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}

      <Text>{`Evidence links: ${risk.factors.reduce((total, factor) => total + factor.evidence.length, 0)} · Generated ${risk.generatedAt}`}</Text>
      {risk.limitations.map((limitation) => (
        <Text key={limitation}>{`Limitation: ${limitation}`}</Text>
      ))}
    </Stack>
  );
}
