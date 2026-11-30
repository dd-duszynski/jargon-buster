import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { APIContext } from "astro";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGuardError, authErrorResponse, requireAuthenticatedSession } from "@/lib/auth-guard";
import type { Database } from "@/lib/database.types";
import { suggestDomainsForTerm } from "@/lib/domain-suggester";
import { PREDEFINED_DOMAINS } from "@/lib/feynman-prompt";
import { POST } from "./suggest-domains";

vi.mock("@/lib/auth-guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-guard")>();
  return {
    ...actual,
    requireAuthenticatedSession: vi.fn(),
  };
});

vi.mock("@/lib/domain-suggester", () => ({
  suggestDomainsForTerm: vi.fn(),
}));

const mockRequireAuthenticatedSession = vi.mocked(requireAuthenticatedSession);
const mockSuggestDomainsForTerm = vi.mocked(suggestDomainsForTerm);

function createMockContext(body: unknown, rawBody?: string): APIContext {
  const request = new Request("http://localhost/api/concepts/suggest-domains", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody ?? JSON.stringify(body),
  });

  return {
    request,
    locals: {},
    cookies: {},
  } as unknown as APIContext;
}

function mockAuthenticatedSession(): void {
  mockRequireAuthenticatedSession.mockReturnValue({
    ok: true,
    session: {
      user: { id: "user-123" } as User,
      supabase: {} as SupabaseClient<Database>,
    },
  });
}

describe("POST /api/concepts/suggest-domains", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthenticatedSession();
  });

  it("returns 401 when session is unauthenticated", async () => {
    mockRequireAuthenticatedSession.mockReturnValue({
      ok: false,
      response: authErrorResponse(new AuthGuardError("UNAUTHENTICATED", "Authentication required.")),
    });

    const response = await POST(createMockContext({ term: "rekurencja" }));

    expect(response.status).toBe(401);
    expect(mockSuggestDomainsForTerm).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid JSON body", async () => {
    const response = await POST(createMockContext(undefined, "{invalid"));

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("INVALID_INPUT");
  });

  it("returns 400 when term is empty or exceeds 80 characters", async () => {
    const emptyResponse = await POST(createMockContext({ term: "   " }));
    expect(emptyResponse.status).toBe(400);

    const longResponse = await POST(createMockContext({ term: "a".repeat(81) }));
    expect(longResponse.status).toBe(400);
  });

  it("returns 200 with llm domains on success", async () => {
    mockSuggestDomainsForTerm.mockResolvedValue(["Informatyka", "Matematyka", "Algorytmika"]);

    const response = await POST(createMockContext({ term: "  rekurencja  " }));

    expect(response.status).toBe(200);
    expect(mockSuggestDomainsForTerm).toHaveBeenCalledWith("rekurencja");
    await expect(response.json()).resolves.toEqual({
      domains: ["Informatyka", "Matematyka", "Algorytmika"],
      source: "llm",
    });
  });

  it("returns 200 with predefined fallback domains when suggester throws", async () => {
    mockSuggestDomainsForTerm.mockRejectedValue(new Error("Upstream failure"));

    const response = await POST(createMockContext({ term: "rekurencja" }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      domains: PREDEFINED_DOMAINS.slice(0, 4).map((domain) => domain.label),
      source: "fallback",
    });
  });
});
