import "server-only";

import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const OTP_EXPIRATION_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_RESENDS = 3;
export const REQUEST_LIMIT_WINDOW_MS = 60 * 60 * 1000;
export const REQUEST_LIMIT = 5;

export type ResetEmailError =
  | "missing_configuration"
  | "invalid_api_key"
  | "sender_not_verified"
  | "delivery_rejected"
  | "provider_unavailable";

export type ResetEmailResult = { ok: true } | { ok: false; reason: ResetEmailError };

function getHashSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET must be configured.");
  return secret;
}

export function hashResetValue(challengeId: string, value: string): string {
  return createHmac("sha256", getHashSecret())
    .update(`${challengeId}:${value}`)
    .digest("hex");
}

export function isResetValueValid(challengeId: string, value: string, hash: string): boolean {
  const candidate = Buffer.from(hashResetValue(challengeId, value), "hex");
  const stored = Buffer.from(hash, "hex");
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

export function generateOtp(): string {
  return String(randomInt(1000, 10000));
}

export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}

export function getMissingEmailConfiguration(): string[] {
  const missing: string[] = [];
  if (!process.env.RESEND_API_KEY?.trim()) missing.push("RESEND_API_KEY");
  if (!process.env.EMAIL_FROM?.trim()) missing.push("EMAIL_FROM");
  return missing;
}

function getEmailConfiguration(): { apiKey: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export async function sendResetOtp(email: string, otp: string): Promise<ResetEmailResult> {
  const config = getEmailConfiguration();
  if (!config) return { ok: false, reason: "missing_configuration" };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: ["Bearer", config.apiKey].join(" "),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: [email],
        subject: "Your EscapeRoute password reset code",
        text: `Your EscapeRoute password reset code is ${otp}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (response.ok) return { ok: true };
    if (response.status === 401) return { ok: false, reason: "invalid_api_key" };
    if (response.status === 403) return { ok: false, reason: "sender_not_verified" };
    if (response.status >= 500) return { ok: false, reason: "provider_unavailable" };
    return { ok: false, reason: "delivery_rejected" };
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return { ok: false, reason: "provider_unavailable" };
    }
    return { ok: false, reason: "provider_unavailable" };
  }
}

export function resetEmailFailureMessage(reason: ResetEmailError): string {
  switch (reason) {
    case "missing_configuration":
      return "Password reset email is not configured. Set RESEND_API_KEY and EMAIL_FROM.";
    case "invalid_api_key":
      return "Password reset email could not be sent. Check the Resend API key configuration.";
    case "sender_not_verified":
      return "Password reset email could not be sent. Verify the EMAIL_FROM sender in Resend.";
    case "delivery_rejected":
      return "The email service rejected the reset email. Check the sender and recipient configuration.";
    case "provider_unavailable":
      return "The email service is temporarily unavailable. Please try again later.";
  }
}

function requestRateLimitKey(request: Request): string {
  const clientIp =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return createHmac("sha256", getHashSecret())
    .update(`password-reset-request:${clientIp}`)
    .digest("hex");
}

export async function consumeRequestRateLimit(request: Request): Promise<boolean> {
  const key = requestRateLimitKey(request);
  const now = new Date();
  let record = await prisma.passwordResetRateLimit.upsert({
    where: { key },
    create: { key, attempts: 1, windowStartedAt: now },
    update: { attempts: { increment: 1 } },
  });

  if (record.windowStartedAt.getTime() <= now.getTime() - REQUEST_LIMIT_WINDOW_MS) {
    const reset = await prisma.passwordResetRateLimit.updateMany({
      where: { key, windowStartedAt: record.windowStartedAt },
      data: { attempts: 1, windowStartedAt: now },
    });
    if (reset.count) {
      record = { ...record, attempts: 1, windowStartedAt: now };
    } else {
      record = await prisma.passwordResetRateLimit.findUniqueOrThrow({ where: { key } });
    }
  }

  return record.attempts <= REQUEST_LIMIT;
}
