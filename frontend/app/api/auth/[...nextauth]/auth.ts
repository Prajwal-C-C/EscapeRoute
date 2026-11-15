import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { NextAuthOptions } from "next-auth";
import type { Adapter } from "next-auth/adapters";
import { prisma } from "@/lib/prisma";

async function assignGeneratedUsername(userId: string): Promise<string | null> {
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true },
  });
  if (!existingUser || existingUser.username) return existingUser?.username ?? null;

  const baseUsername = `traveler_${userId.replace(/-/g, "").slice(0, 23)}`;
  let username = baseUsername;
  let suffix = 1;

  while (
    await prisma.user.findFirst({
      where: { username, NOT: { id: userId } },
      select: { id: true },
    })
  ) {
    const suffixText = `_${suffix++}`;
    username = `${baseUsername.slice(0, 32 - suffixText.length)}${suffixText}`;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { username },
    select: { username: true },
  });
  return updatedUser.username;
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      allowDangerousEmailAccountLinking: true,
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const identifier = credentials?.identifier?.trim().toLowerCase();
        if (!identifier || !credentials?.password) {
          return null;
        }

        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: { equals: identifier, mode: "insensitive" } },
              { username: { equals: identifier, mode: "insensitive" } },
            ],
          },
        });

        if (!user || !user.password) {
          return null;
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);

        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          username: user.username,
        };
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/?showLogin=true",
    error: "/?showLogin=true",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") {
        return true;
      }

      if (
        !user.email ||
        !profile ||
        !("email_verified" in profile) ||
        profile.email_verified !== true
      ) {
        return false;
      }

      const email = user.email.trim().toLowerCase();
      user.email = email;
      const databaseUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true, username: true, name: true },
      });

      if (!databaseUser) {
        return true;
      }

      const profileName = user.name?.trim();
      const updates: { name?: string } = {};
      if (!databaseUser.username) {
        await assignGeneratedUsername(databaseUser.id);
      }
      if (!databaseUser.name && profileName) {
        updates.name = profileName;
      }
      if (Object.keys(updates).length) {
        await prisma.user.update({ where: { id: databaseUser.id }, data: updates });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }

      if (!token.sub) return token;

      const databaseUser = await prisma.user.findUnique({
        where: { id: token.sub },
        select: { id: true, name: true, username: true, email: true },
      });

      if (databaseUser) {
        token.sub = databaseUser.id;
        token.name = databaseUser.name;
        token.username =
          databaseUser.username ?? (await assignGeneratedUsername(databaseUser.id));
        token.email = databaseUser.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        session.user.name = token.name ?? null;
        session.user.username = token.username ?? null;
        session.user.email = token.email ?? null;
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) await assignGeneratedUsername(user.id);
    },
  },
};
