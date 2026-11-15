// Runtime validation coverage for registration input handling.
import { describe, expect, it } from "vitest";
import { parseRegistrationInput } from "./registration";

describe("parseRegistrationInput", () => {
  it("normalizes usernames and email addresses", () => {
    const result = parseRegistrationInput({
      name: "  Sam Traveler ",
      username: "  Sam.Traveler ",
      email: "  SAM@example.com ",
      password: "secure-password",
    });

    expect(result).toEqual({
      ok: true,
      value: {
        name: "Sam Traveler",
        username: "sam.traveler",
        email: "sam@example.com",
        password: "secure-password",
      },
    });
  });

  it("rejects missing fields and invalid usernames", () => {
    expect(parseRegistrationInput(null).ok).toBe(false);
    expect(
      parseRegistrationInput({
        name: "Sam",
        username: "bad name",
        email: "sam@example.com",
        password: "secure-password",
      }).ok
    ).toBe(false);
  });

  it("rejects malformed email and short passwords", () => {
    const invalidEmail = parseRegistrationInput({
      name: "Sam",
      username: "samtraveler",
      email: "not-an-email",
      password: "secure-password",
    });
    const shortPassword = parseRegistrationInput({
      name: "Sam",
      username: "samtraveler",
      email: "sam@example.com",
      password: "short",
    });

    expect(invalidEmail.ok).toBe(false);
    expect(shortPassword.ok).toBe(false);
  });

  it("rejects passwords that exceed bcrypt's byte limit", () => {
    const result = parseRegistrationInput({
      name: "Sam",
      username: "samtraveler",
      email: "sam@example.com",
      password: "a".repeat(73),
    });

    expect(result.ok).toBe(false);
  });
});
