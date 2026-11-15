import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { NextAuthOptions } from "next-auth";
import type { Adapter } from "next-auth/adapters";

const pgAdapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});

const prisma = new PrismaClient({ adapter: pgAdapter });

async function assignGeneratedUsername(userId: string) {
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true },
  });
  if (!existingUser || existingUser.username) return;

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

  await prisma.user.update({
    where: { id: userId },
    data: { username },
  });
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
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
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email) {
        return true;
      }

      const email = user.email.toLowerCase();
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
      if (user) {
        token.sub = user.id;
        token.name = user.name;
        token.email = user.email;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        if (token.sub) session.user.id = token.sub;
        if (token.name) session.user.name = token.name;
        if (token.email) session.user.email = token.email;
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
