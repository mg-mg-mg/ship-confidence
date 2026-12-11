import Resolver from '@forge/resolver';
import { findOwnerAction, releaseRiskAction, traceDecisionAction } from './handlers/actions';
import { handleMacroRequest, handlePanelRequest } from './handlers/resolvers';

/**
 * Forge entry point.
 *
 * - `releaseRiskAction`, `traceDecisionAction`, `findOwnerAction` back the Rovo
 *   actions, the `rovo:mcp` tools and the `rovo:agent` actions in manifest.yml.
 * - `issuePanelResolver` and `macroResolver` back the Jira issue panel and the
 *   Confluence macro.
 *
 * Handlers receive `unknown` and parse it through the shared contracts, so a
 * malformed payload becomes a typed error instead of a runtime surprise.
 */
const issuePanelResolver = new Resolver();
issuePanelResolver.define('getReleaseRiskForIssue', handlePanelRequest);

const macroResolver = new Resolver();
macroResolver.define('getReleaseRiskForMacro', handleMacroRequest);

export { findOwnerAction, issuePanelResolver, macroResolver, releaseRiskAction, traceDecisionAction };
