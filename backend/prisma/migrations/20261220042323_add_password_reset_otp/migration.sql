-- CreateIndex
CREATE INDEX "PasswordResetOtp_email_expiresAt_idx" ON "PasswordResetOtp"("email", "expiresAt");
