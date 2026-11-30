import { beforeEach, describe, expect, it, vi } from "vitest";
import { suggestDomainsForTerm } from "@/lib/domain-suggester";
import { resetAstroEnvStub, setAstroEnvStub } from "@/test/astro-env-stub";

function createGeminiJsonResponse(candidateObject: unknown, status = 200): Response {
  const envelope = {
    candidates: [
      {
        content: {
          parts: [{ text: JSON.stringify(candidateObject) }],
        },
      },
    ],
  };

  return new Response(JSON.stringify(envelope), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("suggestDomainsForTerm", () => {
  beforeEach(() => {
    resetAstroEnvStub();
    setAstroEnvStub({
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_MODEL: "gemini-3-flash-preview",
    });
  });

  it("sends expected Gemini request and returns deduplicated domains up to 6", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      createGeminiJsonResponse({
        domains: ["Medycyna", "medycyna", "Biologia", "Chemia", "Fizyka", "Psychologia", "Ekologia", "Socjologia"],
      }),
    );

    const result = await suggestDomainsForTerm("homeostaza", { fetchImpl: fetchMock });

    expect(result).toEqual(["Medycyna", "Biologia", "Chemia", "Fizyka", "Psychologia", "Ekologia"]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      "Content-Type": "application/json",
      "x-goog-api-key": "test-gemini-key",
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}") as {
      generationConfig: {
        responseMimeType: string;
        thinkingConfig: { thinkingBudget: number };
        responseSchema: unknown;
      };
    };
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
    expect(body.generationConfig.responseSchema).toEqual({
      type: "OBJECT",
      properties: {
        domains: {
          type: "ARRAY",
          items: { type: "STRING" },
        },
      },
      required: ["domains"],
    });
  });

  it("throws when GEMINI_API_KEY is missing", async () => {
    setAstroEnvStub({ GEMINI_API_KEY: "" });

    await expect(suggestDomainsForTerm("rekurencja")).rejects.toThrow("GEMINI_API_KEY is not configured.");
  });

  it("throws when Gemini returns non-ok status", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("Upstream error", { status: 502 }));

    await expect(suggestDomainsForTerm("rekurencja", { fetchImpl: fetchMock })).rejects.toThrow(
      "Gemini API request failed with status 502.",
    );
  });

  it("throws when Gemini returns invalid schema payload", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      createGeminiJsonResponse({
        domains: [],
      }),
    );

    await expect(suggestDomainsForTerm("rekurencja", { fetchImpl: fetchMock })).rejects.toThrow();
  });
});
