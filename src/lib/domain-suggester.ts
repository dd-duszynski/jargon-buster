import { GEMINI_API_KEY, GEMINI_MODEL } from "astro:env/server";
import { z } from "astro/zod";
import { DEFAULT_GEMINI_MODEL } from "@/lib/llm-gateway";

const GEMINI_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_SUGGEST_TIMEOUT_MS = 3000;
const MAX_SUGGESTED_DOMAINS = 4;

const suggestedDomainsSchema = z.object({
  domains: z.array(z.string().trim().min(1).max(64)).min(1).max(8),
});

const SUGGESTED_DOMAINS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    domains: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["domains"],
} as const;

export interface SuggestDomainsOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function buildSuggestDomainsPrompt(term: string): string {
  return [
    `Podaj od 2 do maksymalnie 4 zwięzłych, odrębnych polskich nazw dziedzin wiedzy lub kontekstów użycia najbardziej trafnych dla pojęcia: "${term.trim()}". Jeśli pojęcie jest jednoznaczne, podaj tylko 2 najbardziej trafne dziedziny.`,
    "Każda nazwa dziedziny powinna być krótka (1-3 słowa), po polsku, bez numeracji i bez powtórzeń.",
    "Zwróć wyłącznie obiekt JSON zgodny ze schematem.",
  ].join(" ");
}

function extractGeminiText(payload: unknown): string {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new Error("Gemini response payload must be a JSON object.");
  }

  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new Error("Gemini response did not include any candidates.");
  }

  const firstCandidate = candidates[0] as { content?: { parts?: unknown } } | undefined;
  const parts = firstCandidate?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new Error("Gemini candidate did not include content parts.");
  }

  const text = (parts[0] as { text?: unknown } | undefined)?.text;
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new Error("Gemini candidate did not include text output.");
  }

  return text;
}

function deduplicateDomains(domains: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const domain of domains) {
    const normalized = domain.toLocaleLowerCase("pl-PL");
    if (seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    unique.push(domain);
    if (unique.length >= MAX_SUGGESTED_DOMAINS) {
      break;
    }
  }

  return unique;
}

export async function suggestDomainsForTerm(term: string, options: SuggestDomainsOptions = {}): Promise<string[]> {
  const apiKey = (options.apiKey ?? GEMINI_API_KEY)?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const model = (options.model ?? GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_SUGGEST_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  const url = `${GEMINI_API_BASE_URL}/${encodeURIComponent(model)}:generateContent`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: buildSuggestDomainsPrompt(term) }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: SUGGESTED_DOMAINS_RESPONSE_SCHEMA,
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Gemini API request failed with status ${response.status}.`);
  }

  const payload: unknown = await response.json();
  const rawText = extractGeminiText(payload);
  const parsedJson: unknown = JSON.parse(rawText);
  const validated = suggestedDomainsSchema.parse(parsedJson);

  return deduplicateDomains(validated.domains);
}
