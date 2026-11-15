export interface RegistrationInput {
  name: string;
  username: string;
  email: string;
  password: string;
}

export type RegistrationInputResult =
  | { ok: true; value: RegistrationInput }
  | { ok: false; error: string };

export function parseRegistrationInput(input: unknown): RegistrationInputResult {
  const body =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const username =
    typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || !username || !email || !password) {
    return {
      ok: false,
      error: "Name, username, email, and password are required.",
    };
  }

  if (name.length > 255 || email.length > 255) {
    return { ok: false, error: "Name and email must be 255 characters or fewer." };
  }

  if (username.length < 3 || username.length > 32 || !/^[a-z0-9._-]+$/.test(username)) {
    return {
      ok: false,
      error:
        "Username must be 3–32 characters and use only letters, numbers, periods, underscores, or hyphens.",
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  if (password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    return { ok: false, error: "Password must be 72 bytes or fewer." };
  }

  return { ok: true, value: { name, username, email, password } };
}
