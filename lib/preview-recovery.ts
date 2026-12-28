import { createHash, timingSafeEqual } from "node:crypto";

export function previewRecoveryGrant() {
  if (process.env.VERCEL_ENV !== "preview" ||
      process.env.VERCEL_GIT_COMMIT_REF !== "test/entrevista-avaliacao-preview") return null;
  try {
    const value = JSON.parse(process.env.PRONTODOC_PREVIEW_RESTORE_GRANT || "{}") as {
      digest?: unknown; expiresAt?: unknown;
    };
    if (typeof value.digest !== "string" || !/^[a-f0-9]{64}$/.test(value.digest) ||
        typeof value.expiresAt !== "number" || !Number.isFinite(value.expiresAt) ||
        value.expiresAt <= Date.now()) return null;
    return { digest: value.digest, expiresAt: value.expiresAt };
  } catch { return null; }
}

export function matchesPreviewRecoveryGrant(order: string, payment: string, code: string) {
  const grant = previewRecoveryGrant();
  if (!grant || !/^[a-f0-9]{64}$/.test(code)) return false;
  const computed = createHash("sha256").update(code + ":" + order + ":" + payment).digest();
  return timingSafeEqual(computed, Buffer.from(grant.digest, "hex"));
}
