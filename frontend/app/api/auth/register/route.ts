import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { parseRegistrationInput } from "@/lib/auth/registration";
import { prisma } from "@/lib/prisma";

function isDatabaseUnavailable(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ["P1001", "P1002", "P1008"].includes(error.code)
  ) {
    return true;
  }

  if (
    error instanceof Prisma.PrismaClientInitializationError &&
    ["P1001", "P1002"].includes(error.errorCode ?? "")
  ) {
    return true;
  }

  let currentError = error;
  for (let depth = 0; depth < 3 && currentError instanceof Error; depth += 1) {
    if (
      "code" in currentError &&
      typeof currentError.code === "string" &&
      ["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT"].includes(
        currentError.code
      )
    ) {
      return true;
    }
    currentError = "cause" in currentError ? currentError.cause : undefined;
  }

  return false;
}

export async function POST(req: Request) {
  try {
    const result = parseRegistrationInput(await req.json());
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const { name, username, email, password } = result.value;

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: email, mode: "insensitive" } },
          { username: { equals: username, mode: "insensitive" } },
        ],
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email or username already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        username,
        email,
        password: hashedPassword,
      },
    });

    return NextResponse.json(
      {
        message: "User created",
        user: { id: user.id, name: user.name, username: user.username },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email or username already exists." }, { status: 409 });
    }

    if (isDatabaseUnavailable(error)) {
      console.error("REGISTER_DATABASE_UNAVAILABLE:", error instanceof Error ? error.name : "UnknownError");
      return NextResponse.json(
        { error: "Registration is temporarily unavailable because the database cannot be reached. Please try again later." },
        { status: 503 }
      );
    }

    console.error("REGISTER_API_CRASH:", error);

    return NextResponse.json(
      { error: "Internal Server Error. Check terminal logs." }, 
      { status: 500 }
    );
  }
}