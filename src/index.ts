import Resolver from '@forge/resolver';
import { findOwnerAction, releaseRiskAction, traceDecisionAction } from './handlers/actions';
import {
  handleMacroConfidenceRequest,
  handleMacroRequest,
  handlePanelConfidenceRequest,
  handlePanelRequest,
} from './handlers/resolvers';

/**
 * Forge entry point.
 *
 * - `releaseRiskAction`, `traceDecisionAction`, `findOwnerAction` back the Rovo
 *   actions, the `rovo:mcp` tools and the `rovo:agent` actions in manifest.yml.
 * - `issuePanelResolver` and `macroResolver` back the Jira issue panel and the
 *   Confluence macro. A resolver module's handler must be the definitions
 *   handler (`getDefinitions()`), not the Resolver instance.
 *
 * Handlers receive `unknown` and parse it through the shared contracts, so a
 * malformed payload becomes a typed error instead of a runtime surprise.
 */
const issuePanel = new Resolver();
issuePanel.define('getReleaseRiskForIssue', handlePanelRequest);
issuePanel.define('getReleaseConfidenceForIssue', (request) => handlePanelConfidenceRequest(request));

const macro = new Resolver();
macro.define('getReleaseRiskForMacro', handleMacroRequest);
macro.define('getReleaseConfidenceForMacro', (request) => handleMacroConfidenceRequest(request));

const issuePanelResolver = issuePanel.getDefinitions();
const macroResolver = macro.getDefinitions();

export { findOwnerAction, issuePanelResolver, macroResolver, releaseRiskAction, traceDecisionAction };
