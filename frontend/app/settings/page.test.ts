import { beforeEach, describe, expect, it, vi } from "vitest";

const { getServerSession, redirect } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`Redirected to ${path}`);
  }),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));

import SettingsPage from "./page";

describe("Settings page access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated users to sign-in", async () => {
    getServerSession.mockResolvedValue(null);

    await expect(SettingsPage()).rejects.toThrow(
      "Redirected to /?showLogin=true&callbackUrl=%2Fsettings",
    );
    expect(redirect).toHaveBeenCalledWith("/?showLogin=true&callbackUrl=%2Fsettings");
  });

  it("renders settings for an authenticated session", async () => {
    getServerSession.mockResolvedValue({ user: { id: "user-1" } });

    const page = await SettingsPage();

    expect(page.type).toBeDefined();
    expect(redirect).not.toHaveBeenCalled();
  });
});
