import { NextResponse } from "next/server";
import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { parseRegistrationInput } from "@/lib/auth/registration";

const pgAdapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string
});
const prisma = new PrismaClient({ adapter: pgAdapter });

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

    console.error("REGISTER_API_CRASH:", error);

    return NextResponse.json(
      { error: "Internal Server Error. Check terminal logs." }, 
      { status: 500 }
    );
  }
}