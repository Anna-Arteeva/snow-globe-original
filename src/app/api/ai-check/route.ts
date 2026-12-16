import { generateText } from "ai";

// Server-side connection check for Vercel AI Gateway.
// Uses a free-tier model; AI_GATEWAY_API_KEY is read from the environment.
export async function GET() {
  try {
    const { text } = await generateText({
      model: "nvidia/nemotron-3.5-lightning-free",
      prompt: "Say hello in one short sentence.",
      reasoning: "none",
      maxOutputTokens: 200,
    });

    return Response.json({ ok: true, answer: text.trim() });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
