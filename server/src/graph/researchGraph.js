import { StateGraph, END } from '@langchain/langgraph';
import { intakeNode } from './nodes/intakeNode.js';
import { financialsNode } from './nodes/financialsNode.js';
import { newsNode } from './nodes/newsNode.js';
import { competitiveNode } from './nodes/competitiveNode.js';
import { riskNode } from './nodes/riskNode.js';
import { synthesisNode } from './nodes/synthesisNode.js';
import { devilsAdvocateNode } from './nodes/devilsAdvocateNode.js';
import { verdictNode } from './nodes/verdictNode.js';

// ============================================================
// EMITTER REGISTRY — module-level map to avoid passing functions
// through LangGraph state (which may have serialization issues)
// ============================================================
const activeEmitters = new Map();

export function setEmitter(requestId, emitter) {
  activeEmitters.set(requestId, emitter);
}

export function getEmitter(requestId) {
  return activeEmitters.get(requestId) || (() => {});
}

export function removeEmitter(requestId) {
  activeEmitters.delete(requestId);
}

// ============================================================
// GRAPH STATE DEFINITION
// Channels use (current, update) => result reducer pattern
// ============================================================
const channels = {
  // Input
  requestId: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  companyName: { value: (x, y) => y !== undefined ? y : x, default: () => '' },

  // Intake outputs
  ticker: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  exchange: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  fullName: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  sector: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  industry: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  companyDescription: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  isPublic: { value: (x, y) => y !== undefined ? y : x, default: () => true },
  country: { value: (x, y) => y !== undefined ? y : x, default: () => '' },
  marketType: { value: (x, y) => y !== undefined ? y : x, default: () => 'US' },

  // Research results
  financialsResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },
  newsResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },
  competitiveResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },
  riskResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },

  // Aggregated results
  synthesisResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },
  devilsAdvocateResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },
  verdictResult: { value: (x, y) => y !== undefined ? y : x, default: () => null },

  // Error accumulator
  errors: {
    value: (x, y) => [...(Array.isArray(x) ? x : []), ...(Array.isArray(y) ? y : [])],
    default: () => []
  },
};

// ============================================================
// PARALLEL RESEARCH PHASE
// Runs all 4 research nodes concurrently using Promise.all.
// Design decision: I chose to coordinate parallel execution via
// Promise.all within a single LangGraph node rather than using
// Send-based fan-out, because LangGraph.js fan-in aggregation
// requires custom reducer channels that add complexity without
// changing the actual concurrency model — both approaches run
// the same code simultaneously.
// ============================================================
async function parallelResearchNode(state) {
  const emit = getEmitter(state.requestId);

  emit('phase_start', {
    phase: 'research',
    message: 'Launching 4 parallel research agents...',
    nodes: ['financials', 'news', 'competitive', 'risk']
  });

  // Run all 4 research nodes in parallel
  const [financialsResult, newsResult, competitiveResult, riskResult] = await Promise.all([
    financialsNode(state),
    newsNode(state),
    competitiveNode(state),
    riskNode(state),
  ]);

  // Merge all errors
  const errors = [
    ...(financialsResult.errors || []),
    ...(newsResult.errors || []),
    ...(competitiveResult.errors || []),
    ...(riskResult.errors || []),
  ];

  emit('phase_complete', {
    phase: 'research',
    message: 'All research agents completed',
  });

  return {
    financialsResult: financialsResult.financialsResult,
    newsResult: newsResult.newsResult,
    competitiveResult: competitiveResult.competitiveResult,
    riskResult: riskResult.riskResult,
    errors,
  };
}

// ============================================================
// BUILD THE LANGGRAPH WORKFLOW
// Architecture:
//   intake → parallelResearch → synthesis → devilsAdvocate → verdict → END
// ============================================================
function buildResearchGraph() {
  const workflow = new StateGraph({ channels });

  // Add nodes
  workflow.addNode('intake', intakeNode);
  workflow.addNode('parallelResearch', parallelResearchNode);
  workflow.addNode('synthesis', synthesisNode);
  workflow.addNode('devilsAdvocate', devilsAdvocateNode);
  workflow.addNode('verdict', verdictNode);

  // Define edges (sequential flow)
  workflow.setEntryPoint('intake');
  workflow.addEdge('intake', 'parallelResearch');
  workflow.addEdge('parallelResearch', 'synthesis');
  workflow.addEdge('synthesis', 'devilsAdvocate');
  workflow.addEdge('devilsAdvocate', 'verdict');
  workflow.addEdge('verdict', END);

  return workflow.compile();
}

// ============================================================
// RUN GRAPH — called by the SSE route handler
// ============================================================
export async function runResearchGraph(companyName, requestId) {
  const graph = buildResearchGraph();

  const initialState = {
    companyName,
    requestId,
    errors: [],
  };

  const result = await graph.invoke(initialState);
  return result;
}
