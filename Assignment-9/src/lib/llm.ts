import { NonRetriableError } from "inngest";
import OpenAI from "openai";
import { parseAnswer, type Answer } from "./workflow";

const REQUEST_TIMEOUT_MS = 30_000;
const SYSTEM_PROMPT =
  "You are one decision step in a workflow. Read the input, then answer the question about it with YES or NO only.";

let client: OpenAI | undefined;

function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  // Retrying cannot fix missing config, so fail the run at once with a clear message.
  if (!apiKey) throw new NonRetriableError("OPENAI_API_KEY is not set. Add it to .env.local and restart `npm run dev`.");
  // Inngest retries the step with backoff; one SDK retry covers a dropped connection without doubling waits.
  client ??= new OpenAI({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
  return client;
}

export async function askYesNo(question: string, input: string): Promise<Answer> {
  const completion = await getClient().chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Question: ${question}\n\nInput:\n${input}` },
    ],
    // Structured output makes the model's reply a JSON object whose answer is exactly "YES" or "NO".
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "decision",
        strict: true,
        schema: {
          type: "object",
          properties: { answer: { type: "string", enum: ["YES", "NO"] } },
          required: ["answer"],
          additionalProperties: false,
        },
      },
    },
  });
  return parseAnswer(completion.choices[0]?.message.content ?? null);
}
