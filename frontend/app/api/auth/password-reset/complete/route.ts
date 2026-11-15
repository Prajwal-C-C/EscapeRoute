import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { hashResetValue, isResetValueValid } from "@/lib/auth/password-reset";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid new password and confirmation." }, { status: 400 });
  }

  const values = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const challengeId = typeof values.challengeId === "string" ? values.challengeId : "";
  const resetToken = typeof values.resetToken === "string" ? values.resetToken : "";
  const password = typeof values.password === "string" ? values.password : "";
  const confirmPassword = typeof values.confirmPassword === "string" ? values.confirmPassword : "";

  if (!/^[0-9a-f-]{36}$/i.test(challengeId) || !/^[0-9a-f]{64}$/i.test(resetToken)) {
    return NextResponse.json({ error: "This password reset is invalid or expired. Start again." }, { status: 400 });
  }
  if (password !== confirmPassword) {
    return NextResponse.json({ error: "The passwords do not match." }, { status: 400 });
  }
  if (
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72 ||
    !/[A-Za-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    return NextResponse.json(
      { error: "Use at least 8 characters, including a letter and a number (maximum 72 bytes)." },
      { status: 400 }
    );
  }

  const challenge = await prisma.passwordResetOtp.findUnique({
    where: { id: challengeId },
    select: {
      resetTokenHash: true,
      verifiedAt: true,
      resetTokenExpiresAt: true,
      usedAt: true,
    },
  });
  if (
    !challenge?.resetTokenHash ||
    !challenge.verifiedAt ||
    !challenge.resetTokenExpiresAt ||
    challenge.resetTokenExpiresAt <= new Date() ||
    challenge.usedAt ||
    !isResetValueValid(challengeId, resetToken, challenge.resetTokenHash)
  ) {
    return NextResponse.json(
      { error: "This password reset is invalid or expired. Start again." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const resetTokenHash = hashResetValue(challengeId, resetToken);
  const now = new Date();
  try {
    const updated = await prisma.$transaction(async (transaction) => {
      const consumed = await transaction.passwordResetOtp.updateMany({
        where: {
          id: challengeId,
          resetTokenHash,
          verifiedAt: { not: null },
          resetTokenExpiresAt: { gt: now },
          usedAt: null,
        },
        data: { usedAt: now, resetTokenHash: null },
      });

      if (!consumed.count) return false;

      const challenge = await transaction.passwordResetOtp.findUniqueOrThrow({
        where: { id: challengeId },
        select: { userId: true },
      });
      await transaction.user.update({
        where: { id: challenge.userId },
        data: { password: passwordHash },
      });
      return true;
    });

    if (!updated) {
      return NextResponse.json(
        { error: "This password reset is invalid or expired. Start again." },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Your password has been updated." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      console.error("PASSWORD_RESET_DATABASE_ERROR:", error.code);
    } else {
      console.error("PASSWORD_RESET_DATABASE_ERROR");
    }
    return NextResponse.json(
      { error: "We couldn't update your password right now. Please try again later." },
      { status: 503 }
    );
  }
}
