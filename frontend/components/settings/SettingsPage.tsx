"use client";

import { useCallback, useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { DEFAULT_TRAVEL_MODES, type DefaultTravelMode } from "@/lib/settings/validation";

interface AccountSettings {
  name: string | null;
  username: string | null;
  email: string;
  createdAt: string | null;
  authenticationMethods: string[];
}

interface SettingsResponse {
  account: AccountSettings;
  preferences: { defaultTravelMode: DefaultTravelMode | null };
}

const travelModeLabels: Record<DefaultTravelMode, string> = {
  car: "Car",
  bike: "Bike",
  bus: "Bus",
  train: "Train",
};

function getErrorMessage(body: unknown, fallback: string): string {
  return typeof body === "object" && body !== null && "error" in body &&
    typeof body.error === "string"
    ? body.error
    : fallback;
}

function formatCreatedAt(value: string | null): string {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [name, setName] = useState("");
  const [defaultTravelMode, setDefaultTravelMode] = useState<DefaultTravelMode>("car");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [accountSaving, setAccountSaving] = useState(false);
  const [preferencesSaving, setPreferencesSaving] = useState(false);
  const [accountMessage, setAccountMessage] = useState("");
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const [accountError, setAccountError] = useState("");
  const [preferencesError, setPreferencesError] = useState("");

  const loadSettings = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/settings", { signal, cache: "no-store" });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(getErrorMessage(body, "Settings could not be loaded."));
      const result = body as SettingsResponse;
      setSettings(result);
      setName(result.account.name ?? "");
      setDefaultTravelMode(result.preferences.defaultTravelMode ?? "car");
    } catch (error) {
      if (signal?.aborted) return;
      setLoadError(error instanceof Error ? error.message : "Settings could not be loaded.");
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => void loadSettings(controller.signal));
    return () => controller.abort();
  }, [loadSettings]);

  const saveAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAccountError("");
    setAccountMessage("");
    setAccountSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(getErrorMessage(body, "Profile could not be updated."));
      const result = body as { account: { name: string } };
      setName(result.account.name);
      setSettings((current) => current
        ? { ...current, account: { ...current.account, name: result.account.name } }
        : current);
      setAccountMessage("Your profile name was updated.");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Profile could not be updated.");
    } finally {
      setAccountSaving(false);
    }
  };

  const savePreferences = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPreferencesError("");
    setPreferencesMessage("");
    setPreferencesSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ defaultTravelMode }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(getErrorMessage(body, "Preferences could not be saved."));
      setPreferencesMessage("Your default travel mode was saved.");
    } catch (error) {
      setPreferencesError(error instanceof Error ? error.message : "Preferences could not be saved.");
    } finally {
      setPreferencesSaving(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">Your EscapeRoute account</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Settings</h1>
          <p className="mt-2 text-base text-slate-600">Manage your account and application preferences.</p>
        </header>

        {isLoading ? (
          <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-3 text-sm font-medium text-slate-600" role="status">
              <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" />
              Loading your account settings…
            </div>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div>
                <h2 className="font-bold text-slate-900">Settings are unavailable</h2>
                <p className="mt-1 text-sm text-slate-600">{loadError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    setLoadError("");
                    void loadSettings();
                  }}
                  className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Try again
                </button>
              </div>
            </div>
          </div>
        ) : settings ? (
          <div className="space-y-6">
            <section aria-labelledby="account-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="account-heading" className="text-lg font-bold text-slate-900">Account Information</h2>
                  <p className="mt-1 text-sm text-slate-500">Your profile details and account record.</p>
                </div>
              </div>
              <form onSubmit={saveAccount} className="mt-6 space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700" htmlFor="settings-name">
                    Profile name
                    <input
                      id="settings-name"
                      autoComplete="name"
                      maxLength={255}
                      required
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        setAccountError("");
                        setAccountMessage("");
                      }}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </label>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700" htmlFor="settings-email">Email address</label>
                    <div className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">
                      <Mail className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <input
                        id="settings-email"
                        readOnly
                        value={settings.account.email}
                        className="min-w-0 flex-1 bg-transparent outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Username</p>
                    <p className="mt-2 flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">
                      {settings.account.username || "Not set"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Account created</p>
                    <p className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">
                      <Clock3 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      {formatCreatedAt(settings.account.createdAt)}
                    </p>
                  </div>
                </div>
                {accountError ? <p role="alert" className="text-sm text-rose-700">{accountError}</p> : null}
                {accountMessage ? (
                  <p role="status" className="flex items-center gap-2 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {accountMessage}
                  </p>
                ) : null}
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={accountSaving || name.trim() === (settings.account.name ?? "")}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {accountSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                    {accountSaving ? "Saving…" : "Save profile"}
                  </button>
                </div>
              </form>
            </section>

            <section aria-labelledby="preferences-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="preferences-heading" className="text-lg font-bold text-slate-900">Application Preferences</h2>
                  <p className="mt-1 text-sm text-slate-500">Choose the starting travel mode for new trip plans.</p>
                </div>
              </div>
              <form onSubmit={savePreferences} className="mt-6">
                <label htmlFor="default-travel-mode" className="block text-sm font-semibold text-slate-700">
                  Default travel mode
                </label>
                <select
                  id="default-travel-mode"
                  value={defaultTravelMode}
                  onChange={(event) => {
                    setDefaultTravelMode(event.target.value as DefaultTravelMode);
                    setPreferencesError("");
                    setPreferencesMessage("");
                  }}
                  className="mt-2 h-11 w-full max-w-sm rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  {DEFAULT_TRAVEL_MODES.map((mode) => (
                    <option key={mode} value={mode}>{travelModeLabels[mode]}</option>
                  ))}
                </select>
                <p className="mt-2 text-sm text-slate-500">New Trip will use this mode unless you have already chosen one for that trip.</p>
                {preferencesError ? <p role="alert" className="mt-3 text-sm text-rose-700">{preferencesError}</p> : null}
                {preferencesMessage ? (
                  <p role="status" className="mt-3 flex items-center gap-2 text-sm text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {preferencesMessage}
                  </p>
                ) : null}
                <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
                  <button
                    type="submit"
                    disabled={preferencesSaving || defaultTravelMode === (settings.preferences.defaultTravelMode ?? "car")}
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {preferencesSaving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                    {preferencesSaving ? "Saving…" : "Save preferences"}
                  </button>
                </div>
              </form>
            </section>

            <section aria-labelledby="notifications-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <BellRing className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="notifications-heading" className="text-lg font-bold text-slate-900">Notification Preferences</h2>
                  <p className="mt-1 text-sm text-slate-500">Notification delivery preferences are not available yet.</p>
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    EscapeRoute does not currently have a notification delivery system or saved notification categories.
                    The in-app trip prompt is local-only, so there are no notification switches to configure.
                  </p>
                </div>
              </div>
            </section>

            <section aria-labelledby="security-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 id="security-heading" className="text-lg font-bold text-slate-900">Security and Account Access</h2>
                  <p className="mt-1 text-sm text-slate-500">Sign-in methods linked to your EscapeRoute account.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {settings.account.authenticationMethods.length > 0 ? settings.account.authenticationMethods.map((method) => (
                      <span key={method} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">{method}</span>
                    )) : (
                      <span className="text-sm text-slate-500">Authentication method unavailable.</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-800">Sign out of EscapeRoute</p>
                  <p className="mt-1 text-sm text-slate-500">End your current session on this device.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut({ callbackUrl: "/" })}
                  className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:self-auto"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
