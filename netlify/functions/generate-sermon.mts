import type { Context } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch (err) {
    return Response.json(
      { error: "Invalid JSON body", details: String(err) },
      { status: 400 },
    );
  }

  const { topic, scripture, tone, length, notes } = body ?? {};

  if (!topic) {
    return Response.json({ error: "Topic is required" }, { status: 400 });
  }

  const hasGatewayKey = !!process.env.ANTHROPIC_API_KEY;
  const hasGatewayBase = !!process.env.ANTHROPIC_BASE_URL;

  if (!hasGatewayKey || !hasGatewayBase) {
    return Response.json(
      {
        error: "Netlify AI Gateway is not configured for this deploy",
        details:
          "ANTHROPIC_API_KEY / ANTHROPIC_BASE_URL were not injected. AI Gateway requires a credit-backed plan and must be enabled for the site. Trigger a new production deploy after enabling it.",
        hasGatewayKey,
        hasGatewayBase,
      },
      { status: 500 },
    );
  }

  const anthropic = new Anthropic();

  const prompt = `Create a ${length}-minute sermon with a ${tone} tone.

Topic: ${topic}
Scripture: ${scripture || "Choose relevant scripture"}
Additional notes: ${notes || "None"}

Format the sermon with:
- A compelling title
- Introduction
- Main points (3-4 points)
- Practical application
- Conclusion/Call to action

Make it biblically sound, engaging, and practical for a church congregation.`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 4000,
      messages: [{ role: "user", content: prompt }],
    });

    const text =
      message.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("\n") || "";

    return Response.json({ text, raw: message });
  } catch (err: any) {
    const status = err?.status ?? 500;
    const details =
      err?.error?.error?.message ||
      err?.error?.message ||
      err?.message ||
      String(err);
    console.error("Anthropic call failed:", status, details);
    return Response.json(
      {
        error: "Anthropic request failed",
        status,
        details,
      },
      { status },
    );
  }
};

export const config = {
  path: "/api/generate-sermon",
};
