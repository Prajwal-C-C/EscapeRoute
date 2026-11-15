"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { motion } from "framer-motion";
import { 
  Mail, Lock, User, Eye, EyeOff, 
  ArrowRight, Check
} from "lucide-react";
import { signIn } from "next-auth/react";

interface AuthModalProps {
  isLogin: boolean;
  onClose: () => void;
  onToggleMode: () => void;
}

type PasswordResetStep = "account" | "otp" | "password";

interface PasswordResetResponse {
  error?: string;
  challengeId?: string;
  resetToken?: string;
  retryAfterSeconds?: number;
}

const authErrorMessages: Record<string, string> = {
  AccessDenied: "Google sign-in was denied. Please try again or use email and password.",
  OAuthAccountNotLinked: "An account already exists for this email. Sign in with email and password instead.",
  OAuthCallback: "Google sign-in could not be completed. Check your Google OAuth callback URL.",
  OAuthSignin: "Google sign-in could not start. Check your Google OAuth credentials and try again.",
  Configuration: "Sign-in is temporarily unavailable. Check the authentication configuration.",
};

export function AuthModal({ isLogin, onClose, onToggleMode }: AuthModalProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [resetStep, setResetStep] = useState<PasswordResetStep | null>(null);
  const [resetChallengeId, setResetChallengeId] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
  const oauthError = searchParams.get("error");
  const displayedAuthError = authError || (oauthError
    ? authErrorMessages[oauthError] || "Sign-in could not be completed. Please try again."
    : "");

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timer = window.setTimeout(() => setResendCountdown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCountdown]);

  const beginPasswordReset = () => {
    setAuthError("");
    setAuthSuccess("");
    setResetStep("account");
  };

  const handleResetAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setAuthError("");
    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: String(formData.get("username") ?? ""),
          email: String(formData.get("email") ?? ""),
        }),
      });
      const data = (await response.json()) as PasswordResetResponse;
      if (!response.ok || !data.challengeId) {
        setAuthError(data.error || "We couldn't verify that username and email combination.");
        return;
      }
      setResetChallengeId(data.challengeId);
      setResendCountdown(60);
      setResetStep("otp");
    } catch {
      setAuthError("We couldn't start password reset. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyResetOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setAuthError("");
    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/auth/password-reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: resetChallengeId,
          otp: String(formData.get("otp") ?? ""),
        }),
      });
      const data = (await response.json()) as PasswordResetResponse;
      if (!response.ok || !data.resetToken) {
        setAuthError(data.error || "That code is incorrect or expired.");
        return;
      }
      setResetToken(data.resetToken);
      setResetStep("password");
    } catch {
      setAuthError("We couldn't verify that code. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendResetOtp = async () => {
    setIsLoading(true);
    setAuthError("");
    try {
      const response = await fetch("/api/auth/password-reset/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: resetChallengeId }),
      });
      const data = (await response.json()) as PasswordResetResponse;
      if (!response.ok) {
        if (data.retryAfterSeconds) setResendCountdown(data.retryAfterSeconds);
        setAuthError(data.error || "We couldn't resend the code. Please try again.");
        return;
      }
      setResendCountdown(60);
    } catch {
      setAuthError("We couldn't resend the code. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompletePasswordReset = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setAuthError("");
    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: resetChallengeId,
          resetToken,
          password: String(formData.get("newPassword") ?? ""),
          confirmPassword: String(formData.get("confirmPassword") ?? ""),
        }),
      });
      const data = (await response.json()) as PasswordResetResponse;
      if (!response.ok) {
        setAuthError(data.error || "We couldn't update your password. Please try again.");
        return;
      }
      setResetStep(null);
      setResetChallengeId("");
      setResetToken("");
      setAuthSuccess("Password updated. Sign in with your new password.");
    } catch {
      setAuthError("We couldn't update your password. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setAuthError("");
    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch (error) {
      console.error("Google sign-in failed:", error);
      setAuthError("Could not connect to Google. Check your internet connection and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setAuthError("");
    setAuthSuccess("");

    try {
      const formData = new FormData(e.currentTarget);
      const name = String(formData.get("name") ?? "").trim();
      const username = String(formData.get("username") ?? "").trim();
      const email = String(formData.get("email") ?? "").trim();
      const identifier = String(formData.get("identifier") ?? "").trim();
      const password = String(formData.get("password") ?? "");

      if (!isLogin) {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name,
            username,
            email,
            password,
          }),
          headers: { "Content-Type": "application/json" },
        });

        const data = await response.json();
        if (!response.ok) {
          setAuthError(data.error || "Registration failed. Please try again.");
          return;
        }

        const signInResult = await signIn("credentials", {
          identifier: username,
          password,
          callbackUrl: "/dashboard",
          redirect: false,
        });

        if (signInResult?.error || !signInResult?.ok) {
          setAuthError("Your account was created, but sign-in failed. Please sign in with your username and password.");
          return;
        }
      } else {
        const signInResult = await signIn("credentials", {
          identifier,
          password,
          callbackUrl: "/dashboard",
          redirect: false,
        });

        if (signInResult?.error || !signInResult?.ok) {
          setAuthError("Invalid username/email or password.");
          return;
        }
      }

      onClose();
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      console.error("Authentication form submission failed:", error);
      setAuthError("We couldn't complete your request. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative">
      <div className="p-6">
        <div className="text-center mb-5">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", delay: 0.1 }}
            className="flex items-center justify-center mx-auto mb-3"
          >
            <div className="w-16 h-16 relative">
              <Image
                src="/images/logo-removebg-preview.png"
                alt="EscapeRoute Logo"
                width={48}
                height={48}
                className="object-contain"
                priority
              />
            </div>
          </motion.div>
          
          <h2 className="text-xl font-bold text-slate-900 mb-1">
            {resetStep ? "Reset your password" : isLogin ? "Welcome back" : "Create account"}
          </h2>
          <p className="text-slate-500 text-xs">
            {resetStep
              ? "Verify your account to choose a new password"
              : isLogin
                ? "Sign in to continue your journey"
                : "Start planning your next adventure"}
          </p>
        </div>

        {resetStep ? (
          <div>
            {displayedAuthError && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {displayedAuthError}
              </p>
            )}
            {resetStep === "account" && (
              <form onSubmit={handleResetAccount} className="space-y-3">
                <div>
                  <label htmlFor="reset-username" className="mb-1 block text-xs font-semibold text-slate-700">Username</label>
                  <input
                    id="reset-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="auth-input w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    required
                    minLength={3}
                    maxLength={100}
                  />
                </div>
                <div>
                  <label htmlFor="reset-email" className="mb-1 block text-xs font-semibold text-slate-700">Email address</label>
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="auth-input w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-teal-500 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isLoading ? "Sending code..." : "Send verification code"}
                </button>
              </form>
            )}
            {resetStep === "otp" && (
              <form onSubmit={handleVerifyResetOtp} className="space-y-3">
                <label htmlFor="reset-otp" className="mb-1 block text-xs font-semibold text-slate-700">4-digit verification code</label>
                <input
                  id="reset-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  className="auth-input w-full rounded-lg border border-slate-200 px-3 py-2 text-center text-lg tracking-[0.4em]"
                  required
                />
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-teal-500 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isLoading ? "Verifying..." : "Verify code"}
                </button>
                <button
                  type="button"
                  onClick={handleResendResetOtp}
                  disabled={isLoading || resendCountdown > 0}
                  className="w-full py-1 text-sm font-medium text-blue-600 disabled:text-slate-400"
                >
                  {resendCountdown > 0 ? `Resend code in ${resendCountdown}s` : "Resend code"}
                </button>
              </form>
            )}
            {resetStep === "password" && (
              <form onSubmit={handleCompletePasswordReset} className="space-y-3">
                <div>
                  <label htmlFor="reset-new-password" className="mb-1 block text-xs font-semibold text-slate-700">New password</label>
                  <input
                    id="reset-new-password"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    className="auth-input w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reset-confirm-password" className="mb-1 block text-xs font-semibold text-slate-700">Confirm new password</label>
                  <input
                    id="reset-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    className="auth-input w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <p className="text-xs text-slate-500">Use at least 8 characters, including a letter and a number.</p>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-teal-500 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isLoading ? "Updating password..." : "Update password"}
                </button>
              </form>
            )}
            <button
              type="button"
              onClick={() => {
                setResetStep(null);
                setAuthError("");
              }}
              className="mt-3 w-full py-2 text-sm text-slate-600 hover:text-slate-900"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <>
        <div className="flex gap-2 mb-4">
          <button 
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="flex-1 flex items-center justify-center gap-2 border border-slate-200 rounded-lg py-2 hover:bg-slate-50 transition-all group disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            <span className="text-slate-600 text-xs font-medium">Google</span>
          </button>
          
        </div>
        {displayedAuthError && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{displayedAuthError}</p>}
        {authSuccess && <p role="status" className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{authSuccess}</p>}

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="px-2 bg-white text-slate-400">or continue with email</span>
          </div>
        </div>

        <form key={isLogin ? "login" : "signup"} onSubmit={handleSubmit} className="space-y-3">
          {!isLogin && (
            <>
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-semibold text-slate-700">Full name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  placeholder="Sarah Kim"
                  autoComplete="name"
                  className="auth-input w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="auth-username" className="mb-1 block text-xs font-semibold text-slate-700">Username</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
                <input
                  id="auth-username"
                  name="username"
                  type="text"
                  placeholder="sarah.kim"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9._-]{3,32}"
                  title="Use 3–32 letters, numbers, periods, underscores, or hyphens."
                  className="auth-input w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
                  required
                />
              </div>
            </div>
            </>
          )}

          <div>
            <label htmlFor="auth-identifier" className="mb-1 block text-xs font-semibold text-slate-700">
              {isLogin ? "Email or username" : "Email"}
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                id="auth-identifier"
                name={isLogin ? "identifier" : "email"}
                type={isLogin ? "text" : "email"}
                placeholder={isLogin ? "Username or hello@example.com" : "hello@example.com"}
                autoComplete={isLogin ? "username" : "email"}
                autoCapitalize="none"
                spellCheck={false}
                className="auth-input w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete={isLogin ? "current-password" : "new-password"}
                minLength={isLogin ? undefined : 8}
                className="auth-input w-full pl-9 pr-9 py-2 border border-slate-200 rounded-lg text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5 text-slate-400" /> : <Eye className="w-3.5 h-3.5 text-slate-400" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between mt-2">
            <button
              type="button"
              onClick={() => setRememberMe(!rememberMe)}
              className="flex items-center gap-2 group"
            >
              <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${rememberMe ? "bg-blue-600 border-blue-600" : "border-slate-300 group-hover:border-blue-500"}`}>
                {rememberMe && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-xs text-slate-600 select-none cursor-pointer">Remember me</span>
            </button>
            {isLogin && (
              <button type="button" onClick={beginPasswordReset} className="text-xs text-blue-600 hover:underline">Forgot password?</button>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-blue-600 to-teal-500 text-white py-2 rounded-lg hover:from-blue-700 hover:to-teal-600 transition-all font-semibold text-sm relative overflow-hidden group"
            >
              <span className={`flex items-center justify-center gap-2 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
                {isLogin ? "Sign In" : "Create Account"}
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </span>
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full border border-slate-200 text-slate-700 py-2 rounded-lg hover:bg-slate-50 transition-all text-sm"
            >
              Cancel
            </button>
          </div>
        </form>

        <p className="text-center text-slate-500 text-xs mt-4">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <button onClick={onToggleMode} className="text-blue-600 font-semibold hover:underline">
            {isLogin ? "Sign up" : "Sign in"}
          </button>
        </p>
          </>
        )}
      </div>
    </div>
  );
}
