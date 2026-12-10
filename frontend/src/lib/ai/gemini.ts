import "server-only";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models";

export type GeminiAttachment = {
  mimeType: string;
  bytes: Uint8Array;
};

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

function apiKey() {
  return process.env.GEMINI_API_KEY?.trim() ?? "";
}

export function isGeminiConfigured() {
  return Boolean(apiKey());
}

/**
 * Calls Gemini with structured JSON output. The key is read only on the server
 * and is sent in a header, never in the URL or to the browser.
 */
export async function callGeminiJson(
  prompt: string,
  attachment: GeminiAttachment,
): Promise<unknown> {
  const key = apiKey();
  if (!key) {
    throw new Error("AI_EXTRACTION_NOT_CONFIGURED");
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const data = Buffer.from(attachment.bytes).toString("base64");

  const response = await fetch(`${API_ROOT}/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inline_data: { mime_type: attachment.mimeType, data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: "application/json",
        maxOutputTokens: 2048,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`AI_EXTRACTION_FAILED_${response.status}`);
  }

  const payload = (await response.json()) as GeminiResponse;
  const raw = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!raw) {
    throw new Error("AI_EXTRACTION_EMPTY");
  }

  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    throw new Error("AI_EXTRACTION_INVALID_JSON");
  }
}

/** Text-only Gemini call used for aggregate narratives. Key stays server-side. */
export async function callGeminiText(prompt: string): Promise<string> {
  const key = apiKey();
  if (!key) {
    throw new Error("AI_EXTRACTION_NOT_CONFIGURED");
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const response = await fetch(`${API_ROOT}/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 400,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`AI_EXTRACTION_FAILED_${response.status}`);
  }

  const payload = (await response.json()) as GeminiResponse;
  const raw = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!raw) {
    throw new Error("AI_EXTRACTION_EMPTY");
  }

  return raw
    .replace(/^```(?:text|markdown|json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim()
    .slice(0, 1500);
}

export function friendlyAiError(error: unknown) {
  const code = error instanceof Error ? error.message : "";

  if (code === "AI_EXTRACTION_NOT_CONFIGURED") {
    return "AI extraction is not configured. Fill in the details manually.";
  }
  if (code.startsWith("AI_EXTRACTION_FAILED_429")) {
    return "The free AI quota is exhausted for now. Fill in the details manually.";
  }
  if (code.startsWith("AI_EXTRACTION_FAILED_")) {
    return `AI extraction failed (${code.replace("AI_EXTRACTION_FAILED_", "")}). Fill in the details manually.`;
  }
  if (code === "AI_EXTRACTION_INVALID_JSON" || code === "AI_EXTRACTION_EMPTY") {
    return "The AI could not read that receipt. Fill in the details manually.";
  }

  return "AI extraction is unavailable. Fill in the details manually.";
}
