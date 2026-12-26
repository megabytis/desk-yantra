// Generic, domain-agnostic guardrails for agent delegation and per-turn execution budgets.
// All fields are optional so existing bots and callers keep their current behavior when unset.

export interface DelegationPolicy {
  /** Peer bot IDs this sender may call via coordinate_bots. An empty array forbids all outgoing delegation. */
  allowedPeers?: readonly string[];
  /** Maximum outgoing delegation depth from this sender (e.g. 1 forbids depth >= 1 from delegating further). */
  maxDelegationDepth?: number;
}

export interface TurnBudget {
  /** Maximum LLM rounds allowed in a single turn. */
  maxSteps?: number;
  /** Maximum tool calls executed in a single turn. */
  maxToolCalls?: number;
  /** Maximum prompt+output context tokens seen on the previous round before starting another round. */
  maxContextTokens?: number;
}

export type GuardrailResult = { ok: true } | { ok: false; error: string };

export type BudgetCheckResult =
  | { ok: true }
  | { ok: false; reason: "max_steps" | "max_tool_calls" | "max_context_tokens"; message: string };

const positiveInt = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;

const nonNegativeInt = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;

/** Copies only valid positive-integer budget fields from a bot record onto a TurnInput. */
export function turnBudgetFields(source: TurnBudget | undefined | null): TurnBudget {
  if (!source) return {};
  const maxSteps = positiveInt(source.maxSteps);
  const maxToolCalls = positiveInt(source.maxToolCalls);
  const maxContextTokens = positiveInt(source.maxContextTokens);
  return {
    ...(maxSteps !== undefined ? { maxSteps } : {}),
    ...(maxToolCalls !== undefined ? { maxToolCalls } : {}),
    ...(maxContextTokens !== undefined ? { maxContextTokens } : {}),
  };
}

/** Validates an outgoing delegation request against self-calls, ancestor cycles, depth limits, and peer allowlists. */
export function checkDelegationGuardrail(input: {
  senderId: string;
  targetIds: readonly string[];
  currentDepth: number;
  ancestorBotIds?: ReadonlySet<string>;
  policy?: DelegationPolicy;
}): GuardrailResult {
  const maxDepth = nonNegativeInt(input.policy?.maxDelegationDepth);
  if (maxDepth !== undefined && input.currentDepth >= maxDepth) {
    return {
      ok: false,
      error: `Delegation blocked: current depth (${input.currentDepth}) reached maxDelegationDepth (${maxDepth}).`,
    };
  }
  const allowed = input.policy?.allowedPeers;
  const allowSet = allowed !== undefined ? new Set(allowed) : undefined;
  for (const targetId of input.targetIds) {
    if (targetId === input.senderId) {
      return { ok: false, error: `Delegation blocked: bot "${input.senderId}" cannot delegate to itself.` };
    }
    if (input.ancestorBotIds?.has(targetId)) {
      return { ok: false, error: `Delegation blocked: delegating to "${targetId}" would create a cycle.` };
    }
    if (allowSet !== undefined && !allowSet.has(targetId)) {
      return {
        ok: false,
        error: allowSet.size === 0
          ? `Delegation blocked: this bot is not allowed to delegate to other bots (allowedPeers is empty).`
          : `Delegation blocked: target "${targetId}" is not in this bot's allowedPeers list.`,
      };
    }
  }
  return { ok: true };
}

/** Checks optional per-turn execution limits before running the next model round or tool call. */
export function checkTurnBudget(
  budget: TurnBudget,
  state: { round: number; toolCalls: number; lastContextTokens: number },
): BudgetCheckResult {
  const maxSteps = positiveInt(budget.maxSteps);
  if (maxSteps !== undefined && state.round >= maxSteps) {
    return {
      ok: false,
      reason: "max_steps",
      message: `Stopped after reaching the per-turn step budget (maxSteps: ${maxSteps}).`,
    };
  }
  const maxContextTokens = positiveInt(budget.maxContextTokens);
  if (maxContextTokens !== undefined && state.lastContextTokens >= maxContextTokens) {
    return {
      ok: false,
      reason: "max_context_tokens",
      message: `Stopped after reaching the per-turn context budget (${state.lastContextTokens} >= ${maxContextTokens} tokens).`,
    };
  }
  const maxToolCalls = positiveInt(budget.maxToolCalls);
  if (maxToolCalls !== undefined && state.toolCalls >= maxToolCalls) {
    return {
      ok: false,
      reason: "max_tool_calls",
      message: `Stopped after reaching the per-turn tool-call budget (maxToolCalls: ${maxToolCalls}).`,
    };
  }
  return { ok: true };
}
