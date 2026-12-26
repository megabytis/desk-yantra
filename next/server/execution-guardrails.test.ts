import { describe, expect, it } from "vitest";
import { checkDelegationGuardrail, checkTurnBudget, turnBudgetFields } from "./execution-guardrails.ts";

describe("generic execution guardrails", () => {
  it("allows delegation when no policy is set and targets are distinct non-ancestors", () => {
    expect(
      checkDelegationGuardrail({
        senderId: "orch",
        targetIds: ["prod", "sup"],
        currentDepth: 0,
        ancestorBotIds: new Set(["user"]),
      }),
    ).toEqual({ ok: true });
  });

  it("blocks self-delegation and ancestor cycles", () => {
    expect(
      checkDelegationGuardrail({ senderId: "a", targetIds: ["a"], currentDepth: 0 }),
    ).toEqual({ ok: false, error: expect.stringContaining("cannot delegate to itself") });

    expect(
      checkDelegationGuardrail({
        senderId: "b",
        targetIds: ["a"],
        currentDepth: 1,
        ancestorBotIds: new Set(["a"]),
      }),
    ).toEqual({ ok: false, error: expect.stringContaining("cycle") });
  });

  it("enforces maxDelegationDepth and allowedPeers (including empty allowlist)", () => {
    expect(
      checkDelegationGuardrail({
        senderId: "specialist",
        targetIds: ["other"],
        currentDepth: 1,
        policy: { maxDelegationDepth: 1 },
      }),
    ).toEqual({ ok: false, error: expect.stringContaining("maxDelegationDepth") });

    expect(
      checkDelegationGuardrail({
        senderId: "specialist",
        targetIds: ["other"],
        currentDepth: 0,
        policy: { allowedPeers: [] },
      }),
    ).toEqual({ ok: false, error: expect.stringContaining("allowedPeers is empty") });

    expect(
      checkDelegationGuardrail({
        senderId: "orch",
        targetIds: ["prod", "rogue"],
        currentDepth: 0,
        policy: { allowedPeers: ["prod", "sup"], maxDelegationDepth: 1 },
      }),
    ).toEqual({ ok: false, error: expect.stringContaining("rogue") });

    expect(
      checkDelegationGuardrail({
        senderId: "orch",
        targetIds: ["prod", "sup"],
        currentDepth: 0,
        policy: { allowedPeers: ["prod", "sup"], maxDelegationDepth: 1 },
      }),
    ).toEqual({ ok: true });
  });

  it("enforces maxSteps, maxToolCalls, and maxContextTokens budgets", () => {
    expect(checkTurnBudget({ maxSteps: 5 }, { round: 4, toolCalls: 0, lastContextTokens: 0 })).toEqual({ ok: true });
    expect(checkTurnBudget({ maxSteps: 5 }, { round: 5, toolCalls: 0, lastContextTokens: 0 })).toMatchObject({
      ok: false,
      reason: "max_steps",
    });

    expect(checkTurnBudget({ maxToolCalls: 10 }, { round: 1, toolCalls: 9, lastContextTokens: 0 })).toEqual({ ok: true });
    expect(checkTurnBudget({ maxToolCalls: 10 }, { round: 1, toolCalls: 10, lastContextTokens: 0 })).toMatchObject({
      ok: false,
      reason: "max_tool_calls",
    });

    expect(checkTurnBudget({ maxContextTokens: 64_000 }, { round: 1, toolCalls: 0, lastContextTokens: 63_999 })).toEqual({ ok: true });
    expect(checkTurnBudget({ maxContextTokens: 64_000 }, { round: 1, toolCalls: 0, lastContextTokens: 64_000 })).toMatchObject({
      ok: false,
      reason: "max_context_tokens",
    });
  });

  it("filters invalid budget values in turnBudgetFields", () => {
    expect(turnBudgetFields({ maxSteps: 12, maxToolCalls: 0, maxContextTokens: -5 })).toEqual({ maxSteps: 12 });
    expect(turnBudgetFields({ maxSteps: 1.5, maxToolCalls: 25, maxContextTokens: 80_000 })).toEqual({
      maxToolCalls: 25,
      maxContextTokens: 80_000,
    });
    expect(turnBudgetFields(undefined)).toEqual({});
  });
});
