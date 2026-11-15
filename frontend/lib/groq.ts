import Groq from "groq-sdk";

let groq: Groq | undefined;

export function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing. Add it to frontend/.env and restart the dev server.");
  }

  groq ??= new Groq({ apiKey });
  return groq;
}