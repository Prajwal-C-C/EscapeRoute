import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import type { Session } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { getDatabaseFailure } from "@/lib/database-errors";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_TRAVEL_MODES,
  parseSettingsUpdate,
  type DefaultTravelMode,
} from "@/lib/settings/validation";

export const dynamic = "force-dynamic";

function getUserId(session: Session | null): string | null {
  const userId = session?.user?.id;
  return typeof userId === "string" && userId.length > 0 ? userId : null;
}

function getAuthenticationMethods(
  password: string | null,
  accounts: Array<{ provider: string }>,
): string[] {
  const methods: string[] = [];
  if (password) methods.push("Email and password");
  if (accounts.some((account) => account.provider === "google")) methods.push("Google");
  return methods;
}

function getDefaultTravelMode(value: string | null): DefaultTravelMode | null {
  return value && DEFAULT_TRAVEL_MODES.some((mode) => mode === value)
    ? (value as DefaultTravelMode)
    : null;
}

export async function GET() {
  try {
    const userId = getUserId(await getServerSession(authOptions));
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        username: true,
        email: true,
        created_at: true,
        password: true,
        accounts: { select: { provider: true } },
        user_preferences: {
          orderBy: { created_at: "desc" },
          take: 1,
          select: { travel_style: true },
        },
      },
    });
    if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });

    return NextResponse.json({
      account: {
        name: user.name,
        username: user.username,
        email: user.email,
        createdAt: user.created_at,
        authenticationMethods: getAuthenticationMethods(user.password, user.accounts),
      },
      preferences: {
        defaultTravelMode: getDefaultTravelMode(user.user_preferences[0]?.travel_style ?? null),
      },
    });
  } catch (error) {
    console.error("Settings could not be loaded:", error);
    const failure = getDatabaseFailure(error, "Settings could not be loaded.");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = getUserId(await getServerSession(authOptions));
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Settings must be valid JSON." }, { status: 400 });
    }

    const result = parseSettingsUpdate(body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    let updatedName: string | null = null;
    if (result.value.name !== undefined) {
      const user = await prisma.user.update({
        where: { id: userId },
        data: { name: result.value.name },
        select: { name: true },
      });
      updatedName = user.name;
    }

    if (result.value.defaultTravelMode !== undefined) {
      const existingPreferences = await prisma.user_preferences.findFirst({
        where: { user_id: userId },
        orderBy: { created_at: "desc" },
        select: { id: true },
      });

      if (existingPreferences) {
        await prisma.user_preferences.update({
          where: { id: existingPreferences.id },
          data: { travel_style: result.value.defaultTravelMode },
        });
      } else {
        await prisma.user_preferences.create({
          data: {
            user_id: userId,
            preferred_foods: [],
            preferred_categories: [],
            travel_style: result.value.defaultTravelMode,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      ...(result.value.name !== undefined ? { account: { name: updatedName } } : {}),
      ...(result.value.defaultTravelMode !== undefined
        ? { preferences: { defaultTravelMode: result.value.defaultTravelMode } }
        : {}),
    });
  } catch (error) {
    console.error("Settings could not be updated:", error);
    const failure = getDatabaseFailure(error, "Settings could not be updated.");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}
