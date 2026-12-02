// Spending guard DETERMINISTIK — murni kode, bukan keputusan LLM.
// Dipanggil SEBELUM signing apa pun. Pelanggaran -> throw, tidak ada pembayaran.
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
    throw new SpendingGuardError("INVALID_AMOUNT", `Jumlah tidak valid: ${amountUsd}. Harus > 0.`);
  }
  if (amountUsd > limits.maxPerTxUsd) {
    throw new SpendingGuardError(
      "EXCEEDS_MAX_PER_TX",
      `Jumlah $${amountUsd.toFixed(4)} melebihi batas per transaksi $${limits.maxPerTxUsd.toFixed(2)}. Ditolak sebelum signing.`,
    );
  }
  if (sessionSpentUsd + amountUsd > limits.maxSessionUsd) {
    throw new SpendingGuardError(
      "EXCEEDS_MAX_SESSION",
      `Total sesi $${(sessionSpentUsd + amountUsd).toFixed(4)} melebihi batas sesi $${limits.maxSessionUsd.toFixed(2)} (terpakai $${sessionSpentUsd.toFixed(4)}). Ditolak sebelum signing.`,
    );
  }
  if (!limits.allowlistedRecipients.includes(recipientAccountId)) {
    throw new SpendingGuardError(
      "RECIPIENT_NOT_ALLOWLISTED",
      `Penerima ${recipientAccountId} tidak ada di allowlist seller terdaftar. Ditolak sebelum signing.`,
    );
  }
  if (amountUsd > limits.requireHumanApprovalAboveUsd) {
    throw new SpendingGuardError(
      "REQUIRES_HUMAN_APPROVAL",
      `Jumlah $${amountUsd.toFixed(4)} di atas ambang persetujuan manusia $${limits.requireHumanApprovalAboveUsd.toFixed(2)}. Butuh persetujuan manusia sebelum signing.`,
    );
  }
}

export function usdToHbar(amountUsd: number, hbarUsdPrice: number): number {
  return Math.round((amountUsd / hbarUsdPrice) * 1e8) / 1e8;
}
