CREATE TABLE "password_reset_otps" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "otpHash" VARCHAR(64) NOT NULL,
    "resetTokenHash" VARCHAR(64),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "resendCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSentAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "verifiedAt" TIMESTAMPTZ(6),
    "resetTokenExpiresAt" TIMESTAMPTZ(6),
    "usedAt" TIMESTAMPTZ(6),

    CONSTRAINT "password_reset_otps_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "password_reset_rate_limits" (
    "key" VARCHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "windowStartedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_rate_limits_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "password_reset_otps_userId_createdAt_idx"
    ON "password_reset_otps"("userId", "createdAt");

CREATE INDEX "password_reset_rate_limits_windowStartedAt_idx"
    ON "password_reset_rate_limits"("windowStartedAt");

ALTER TABLE "password_reset_otps"
    ADD CONSTRAINT "password_reset_otps_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
