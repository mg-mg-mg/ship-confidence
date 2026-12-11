import ForgeReconciler from '@forge/react';
import { invoke, view } from '@forge/bridge';
import { z } from 'zod';
import { MacroContextSchema } from '../shared/contracts';
import { ReleaseConfidenceScreen } from './release-confidence-screen';

const MacroViewContextSchema = z
  .object({
    extension: z.object({
      config: MacroContextSchema.strip().optional(),
    }),
  })
  .loose();

async function loadMacroConfidence(): Promise<unknown> {
  const context = MacroViewContextSchema.safeParse(await view.getContext());
  if (!context.success) {
    throw new Error('This macro cannot read its configuration from the page context.');
  }
  return await invoke('getReleaseConfidenceForMacro', context.data.extension.config ?? {});
}

ForgeReconciler.render(<ReleaseConfidenceScreen load={loadMacroConfidence} />);
