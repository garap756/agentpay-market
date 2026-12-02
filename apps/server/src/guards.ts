// DETERMINISTIC spending guard — pure code, not an LLM decision.
// Called BEFORE any signing. Violation -> throw, no payment happens.
export interface GuardInput {
  amountUsd: number;
  recipientAccountId: string;
  sessionSpentUsd: number;
  token: string;
}

export interface GuardLimits {
  maxPerTxUsd: number;
  maxSessionUsd: number;
  requireHumanApprovalAboveUsd: number;
  allowlistedRecipients: string[];
}

export class SpendingGuardError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = "SpendingGuardError";
  }
}

export function checkSpendingGuard(input: GuardInput, limits: GuardLimits): void {
  const { amountUsd, recipientAccountId, sessionSpentUsd } = input;
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    throw new SpendingGuardError("INVALID_AMOUNT", `Invalid amount: ${amountUsd}. Must be > 0.`);
  }
  if (amountUsd > limits.maxPerTxUsd) {
    throw new SpendingGuardError(
      "EXCEEDS_MAX_PER_TX",
      `Amount $${amountUsd.toFixed(4)} exceeds the per-transaction limit $${limits.maxPerTxUsd.toFixed(2)}. Rejected before signing.`,
    );
  }
  if (sessionSpentUsd + amountUsd > limits.maxSessionUsd) {
    throw new SpendingGuardError(
      "EXCEEDS_MAX_SESSION",
      `Session total $${(sessionSpentUsd + amountUsd).toFixed(4)} exceeds the session limit $${limits.maxSessionUsd.toFixed(2)} (used $${sessionSpentUsd.toFixed(4)}). Rejected before signing.`,
    );
  }
  if (!limits.allowlistedRecipients.includes(recipientAccountId)) {
    throw new SpendingGuardError(
      "RECIPIENT_NOT_ALLOWLISTED",
      `Recipient ${recipientAccountId} is not in the allowlist of registered sellers. Rejected before signing.`,
    );
  }
  if (amountUsd > limits.requireHumanApprovalAboveUsd) {
    throw new SpendingGuardError(
      "REQUIRES_HUMAN_APPROVAL",
      `Amount $${amountUsd.toFixed(4)} is above the human-approval threshold $${limits.requireHumanApprovalAboveUsd.toFixed(2)}. Human approval is required before signing.`,
    );
  }
}

export function usdToHbar(amountUsd: number, hbarUsdPrice: number): number {
  return Math.round((amountUsd / hbarUsdPrice) * 1e8) / 1e8;
}
