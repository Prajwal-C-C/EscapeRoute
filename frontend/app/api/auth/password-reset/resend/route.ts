import { NextResponse } from "next/server";
import {
  generateOtp,
  hashResetValue,
  OTP_EXPIRATION_MS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  OTP_RESEND_COOLDOWN_MS,
  resetEmailFailureMessage,
  sendResetOtp,
} from "@/lib/auth/password-reset";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "This reset request is invalid. Start again." }, { status: 400 });
  }

  const challengeId =
    body && typeof body === "object" && "challengeId" in body && typeof body.challengeId === "string"
      ? body.challengeId
      : "";
  if (!/^[0-9a-f-]{36}$/i.test(challengeId)) {
    return NextResponse.json({ error: "This reset request is invalid. Start again." }, { status: 400 });
  }

  const challenge = await prisma.passwordResetOtp.findUnique({
    where: { id: challengeId },
    select: {
      id: true,
      resendCount: true,
      attempts: true,
      lastSentAt: true,
      usedAt: true,
      verifiedAt: true,
      user: { select: { email: true } },
    },
  });

  if (
    !challenge ||
    challenge.usedAt ||
    challenge.verifiedAt ||
    challenge.attempts >= OTP_MAX_ATTEMPTS ||
    challenge.resendCount >= OTP_MAX_RESENDS
  ) {
    return NextResponse.json({ error: "This reset request is no longer available. Start again." }, { status: 400 });
  }

  const now = new Date();
  const waitMs = challenge.lastSentAt.getTime() + OTP_RESEND_COOLDOWN_MS - now.getTime();
  if (waitMs > 0) {
    return NextResponse.json(
      { error: "Please wait before requesting another code.", retryAfterSeconds: Math.ceil(waitMs / 1000) },
      { status: 429 }
    );
  }

  const otp = generateOtp();
  const update = await prisma.passwordResetOtp.updateMany({
    where: {
      id: challenge.id,
      resendCount: challenge.resendCount,
      lastSentAt: challenge.lastSentAt,
      attempts: { lt: OTP_MAX_ATTEMPTS },
      usedAt: null,
      verifiedAt: null,
    },
    data: {
      otpHash: hashResetValue(challenge.id, otp),
      expiresAt: new Date(now.getTime() + OTP_EXPIRATION_MS),
      lastSentAt: now,
      resendCount: { increment: 1 },
    },
  });

  if (!update.count) {
    return NextResponse.json({ error: "This reset request is no longer available. Start again." }, { status: 400 });
  }

  const delivery = await sendResetOtp(challenge.user.email, otp);
  if (!delivery.ok) {
    await prisma.passwordResetOtp.updateMany({
      where: { id: challenge.id, usedAt: null },
      data: { usedAt: new Date(), resetTokenHash: null },
    });
    console.error("PASSWORD_RESET_EMAIL_DELIVERY_FAILED:", delivery.reason);
    return NextResponse.json(
      { error: resetEmailFailureMessage(delivery.reason) },
      { status: 503 }
    );
  }

  return NextResponse.json({ message: "A new reset code was sent." });
}
