import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({
  prisma: {
    user: { findFirst: vi.fn(), update: vi.fn() },
    passwordResetOtp: {
      count: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    passwordResetRateLimit: {
      deleteMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany: vi.fn(),
      upsert: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("bcryptjs", () => ({
  default: { hash: vi.fn(async (password: string) => `bcrypt:${password}`) },
}));

import { POST as requestReset } from "../../app/api/auth/password-reset/request/route";
import { POST as resendReset } from "../../app/api/auth/password-reset/resend/route";
import { POST as verifyReset } from "../../app/api/auth/password-reset/verify/route";
import { POST as completeReset } from "../../app/api/auth/password-reset/complete/route";
import { hashResetValue, sendResetOtp } from "./password-reset";

const challengeId = "e9c13d7b-9a7a-4a2d-b1ab-6e1020f2c739";

function post(body: unknown) {
  return new Request("http://localhost/api/auth/password-reset", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "203.0.113.1" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_SECRET", "test-only-reset-secret");
  vi.stubEnv("RESEND_API_KEY", "test-only-resend-key");
  vi.stubEnv("EMAIL_FROM", "EscapeRoute <reset@example.test>");

  prisma.passwordResetRateLimit.upsert.mockResolvedValue({
    key: "rate-key",
    attempts: 1,
    windowStartedAt: new Date(),
  });
  prisma.passwordResetRateLimit.deleteMany.mockResolvedValue({ count: 0 });
  prisma.passwordResetOtp.deleteMany.mockResolvedValue({ count: 0 });
  prisma.passwordResetOtp.count.mockResolvedValue(0);
  prisma.passwordResetOtp.updateMany.mockResolvedValue({ count: 1 });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
});

describe("password reset APIs", () => {
  it("reports missing email configuration without attempting delivery", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    await expect(sendResetOtp("traveler@example.test", "4286")).resolves.toEqual({
      ok: false,
      reason: "missing_configuration",
    });
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("reports exactly which email settings are missing from the request API", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    const response = await requestReset(
      post({ username: "traveler.one", email: "traveler@example.test" })
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Password reset email is not configured. Missing environment variable: RESEND_API_KEY.",
    });
    expect(prisma.passwordResetRateLimit.upsert).not.toHaveBeenCalled();
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it.each([
    [401, "invalid_api_key"],
    [403, "sender_not_verified"],
    [422, "delivery_rejected"],
    [503, "provider_unavailable"],
  ] as const)("classifies Resend HTTP %s failures safely", async (status, reason) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));

    await expect(sendResetOtp("traveler@example.test", "4286")).resolves.toEqual({
      ok: false,
      reason,
    });
    vi.unstubAllEnvs();
  });

  it("rejects mismatched username and email without creating a challenge", async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    const response = await requestReset(post({ username: "traveler.one", email: "wrong@example.test" }));

    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("error");
    expect(prisma.passwordResetOtp.create).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("sends a four-digit OTP but never returns it or stores it in plaintext", async () => {
    prisma.user.findFirst.mockResolvedValue({ id: "user-1", email: "traveler@example.test" });
    prisma.passwordResetOtp.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: data.id,
    }));

    const response = await requestReset(
      post({ username: "traveler.one", email: "traveler@example.test" })
    );
    const responseBody = await response.json();
    const emailPayload = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string) as { text: string };
    const otp = emailPayload.text.match(/\b\d{4}\b/)?.[0];

    expect(response.status).toBe(200);
    expect(responseBody.challengeId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(prisma.passwordResetOtp.create.mock.calls[0][0].data.id).toBe(responseBody.challengeId);
    expect(otp).toMatch(/^\d{4}$/);
    expect(responseBody).not.toHaveProperty("otp");
    if (!otp) throw new Error("The test email did not contain a four-digit OTP.");
    expect(prisma.passwordResetOtp.create.mock.calls[0][0].data.otpHash).toBe(
      hashResetValue(responseBody.challengeId, otp)
    );
    vi.unstubAllEnvs();
  });

  it("rejects incorrect and expired OTPs and enforces resend cooldown", async () => {
    prisma.passwordResetOtp.findUnique
      .mockResolvedValueOnce({
        id: challengeId,
        otpHash: hashResetValue(challengeId, "1234"),
        attempts: 0,
        expiresAt: new Date(Date.now() + 60_000),
        verifiedAt: null,
        usedAt: null,
      })
      .mockResolvedValueOnce({
        id: challengeId,
        otpHash: hashResetValue(challengeId, "1234"),
        attempts: 0,
        expiresAt: new Date(Date.now() - 1),
        verifiedAt: null,
        usedAt: null,
      })
      .mockResolvedValueOnce({
        id: challengeId,
        resendCount: 0,
        attempts: 0,
        lastSentAt: new Date(),
        usedAt: null,
        verifiedAt: null,
        user: { email: "traveler@example.test" },
      });

    const incorrect = await verifyReset(post({ challengeId, otp: "4321" }));
    const expired = await verifyReset(post({ challengeId, otp: "1234" }));
    const resend = await resendReset(post({ challengeId }));

    expect(incorrect.status).toBe(400);
    expect(expired.status).toBe(400);
    expect(resend.status).toBe(429);
    expect(prisma.passwordResetOtp.updateMany).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });

  it("verifies the OTP and atomically consumes the reset token while updating the password", async () => {
    const otp = "4286";
    prisma.passwordResetOtp.findUnique.mockResolvedValue({
      id: challengeId,
      otpHash: hashResetValue(challengeId, otp),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      verifiedAt: null,
      usedAt: null,
    });

    const verified = await verifyReset(post({ challengeId, otp }));
    const verifiedBody = await verified.json();
    expect(verified.status).toBe(200);
    expect(verifiedBody.resetToken).toMatch(/^[0-9a-f]{64}$/);
    prisma.passwordResetOtp.findUnique.mockResolvedValue({
      resetTokenHash: hashResetValue(challengeId, verifiedBody.resetToken),
      verifiedAt: new Date(),
      resetTokenExpiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });

    const transaction = {
      passwordResetOtp: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ userId: "user-1" }),
      },
      user: { update: vi.fn().mockResolvedValue({ id: "user-1" }) },
    };
    prisma.$transaction.mockImplementation(async (callback) => callback(transaction));

    const completed = await completeReset(
      post({
        challengeId,
        resetToken: verifiedBody.resetToken,
        password: "NewPassword123",
        confirmPassword: "NewPassword123",
      })
    );

    expect(completed.status).toBe(200);
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { password: "bcrypt:NewPassword123" },
    });
    expect(transaction.passwordResetOtp.updateMany.mock.calls[0][0].data.resetTokenHash).not.toBe(
      verifiedBody.resetToken
    );
    vi.unstubAllEnvs();
  });
});
