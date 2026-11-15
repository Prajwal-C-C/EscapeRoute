import { NextResponse } from "next/server";
import {
  generateResetToken,
  hashResetValue,
  isResetValueValid,
  OTP_MAX_ATTEMPTS,
} from "@/lib/auth/password-reset";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const invalidCodeResponse = () =>
  NextResponse.json({ error: "That code is incorrect, expired, or has already been used." }, { status: 400 });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidCodeResponse();
  }

  const values = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const challengeId = typeof values.challengeId === "string" ? values.challengeId : "";
  const otp = typeof values.otp === "string" ? values.otp.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(challengeId) || !/^\d{4}$/.test(otp)) {
    return invalidCodeResponse();
  }

  const challenge = await prisma.passwordResetOtp.findUnique({
    where: { id: challengeId },
    select: {
      id: true,
      otpHash: true,
      attempts: true,
      expiresAt: true,
      verifiedAt: true,
      usedAt: true,
    },
  });
  const now = new Date();
  if (
    !challenge ||
    challenge.usedAt ||
    challenge.verifiedAt ||
    challenge.expiresAt <= now ||
    challenge.attempts >= OTP_MAX_ATTEMPTS
  ) {
    return invalidCodeResponse();
  }

  const matches = isResetValueValid(challenge.id, otp, challenge.otpHash);
  if (!matches) {
    const attempt = await prisma.passwordResetOtp.updateMany({
      where: {
        id: challenge.id,
        attempts: challenge.attempts,
        usedAt: null,
        verifiedAt: null,
        expiresAt: { gt: now },
      },
      data: { attempts: { increment: 1 } },
    });
    if (attempt.count && challenge.attempts + 1 >= OTP_MAX_ATTEMPTS) {
      await prisma.passwordResetOtp.updateMany({
        where: { id: challenge.id, attempts: { gte: OTP_MAX_ATTEMPTS }, usedAt: null },
        data: { usedAt: new Date() },
      });
    }
    return invalidCodeResponse();
  }

  const resetToken = generateResetToken();
  const verified = await prisma.passwordResetOtp.updateMany({
    where: {
      id: challenge.id,
      attempts: challenge.attempts,
      usedAt: null,
      verifiedAt: null,
      expiresAt: { gt: now },
    },
    data: {
      attempts: { increment: 1 },
      verifiedAt: now,
      resetTokenHash: hashResetValue(challenge.id, resetToken),
      resetTokenExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
    },
  });

  if (!verified.count) return invalidCodeResponse();
  return NextResponse.json({ resetToken });
}
