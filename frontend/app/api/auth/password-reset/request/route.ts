import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  consumeRequestRateLimit,
  generateOtp,
  getMissingEmailConfiguration,
  hashResetValue,
  OTP_EXPIRATION_MS,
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
    return NextResponse.json({ error: "Enter a valid username and email address." }, { status: 400 });
  }

  const values = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const username = typeof values.username === "string" ? values.username.trim().toLowerCase() : "";
  const email = typeof values.email === "string" ? values.email.trim().toLowerCase() : "";
  if (
    username.length < 3 ||
    username.length > 100 ||
    !/^[a-z0-9._-]+$/.test(username) ||
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return NextResponse.json({ error: "Enter a valid username and email address." }, { status: 400 });
  }

  const missingEmailConfiguration = getMissingEmailConfiguration();
  if (missingEmailConfiguration.length) {
    return NextResponse.json(
      {
        error: `Password reset email is not configured. Missing environment variable${
          missingEmailConfiguration.length > 1 ? "s" : ""
        }: ${missingEmailConfiguration.join(", ")}.`,
      },
      { status: 503 }
    );
  }

  if (!(await consumeRequestRateLimit(request))) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429 }
    );
  }

  const now = new Date();
  await Promise.all([
    prisma.passwordResetOtp.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
    }),
    prisma.passwordResetRateLimit.deleteMany({
      where: { windowStartedAt: { lt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } },
    }),
  ]);

  const user = await prisma.user.findFirst({
    where: {
      username: { equals: username, mode: "insensitive" },
      email: { equals: email, mode: "insensitive" },
    },
    select: { id: true, email: true },
  });

  if (!user) {
    return NextResponse.json(
      { error: "We couldn't verify that username and email combination." },
      { status: 400 }
    );
  }

  const windowStart = new Date(Date.now() - 15 * 60 * 1000);
  const recentRequestCount = await prisma.passwordResetOtp.count({
    where: { userId: user.id, createdAt: { gte: windowStart } },
  });
  if (recentRequestCount >= 3) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429 }
    );
  }

  await prisma.passwordResetOtp.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: now, resetTokenHash: null },
  });

  const otp = generateOtp();
  const challengeId = randomUUID();
  const challenge = await prisma.passwordResetOtp.create({
    data: {
      id: challengeId,
      userId: user.id,
      otpHash: hashResetValue(challengeId, otp),
      expiresAt: new Date(now.getTime() + OTP_EXPIRATION_MS),
      lastSentAt: now,
    },
    select: { id: true },
  });

  const delivery = await sendResetOtp(user.email, otp);
  if (!delivery.ok) {
    await prisma.passwordResetOtp.update({
      where: { id: challenge.id },
      data: { usedAt: new Date() },
    });
    console.error("PASSWORD_RESET_EMAIL_DELIVERY_FAILED:", delivery.reason);
    return NextResponse.json(
      { error: resetEmailFailureMessage(delivery.reason) },
      { status: 503 }
    );
  }

  return NextResponse.json({
    message: "A reset code was sent to your registered email address.",
    challengeId: challenge.id,
  });
}
