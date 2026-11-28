import { describe, it, expect, vi, beforeEach } from "vitest";
import type { APIContext } from "astro";
import { GET } from "./callback";
import { createClient } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  createClient: vi.fn(),
}));

const mockedCreateClient = vi.mocked(createClient);

function makeContext(url: string) {
  const redirect = vi.fn<(target: string, status?: number) => Response>(
    (target, status = 302) => new Response(null, { status, headers: { Location: target } }),
  );
  return {
    request: new Request(url, { method: "GET" }),
    cookies: {} as APIContext["cookies"],
    redirect,
  } as unknown as APIContext & { redirect: ReturnType<typeof vi.fn> };
}

describe("GET /api/auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to /auth/signin?error=missing_code when code is absent", async () => {
    const ctx = makeContext("http://localhost:4321/api/auth/callback");

    const res = await GET(ctx);

    expect(mockedCreateClient).not.toHaveBeenCalled();
    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=missing_code");
    expect(res.status).toBe(302);
  });

  it("redirects to /auth/signin?error=oauth_callback_failed when Supabase is not configured", async () => {
    mockedCreateClient.mockReturnValue(null);
    const ctx = makeContext("http://localhost:4321/api/auth/callback?code=auth-code-123");

    const res = await GET(ctx);

    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=oauth_callback_failed");
    expect(res.status).toBe(302);
  });

  it("redirects to /auth/signin?error=oauth_callback_failed when exchangeCodeForSession fails", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: { message: "Invalid code" } });
    mockedCreateClient.mockReturnValue({ auth: { exchangeCodeForSession } } as never);
    const ctx = makeContext("http://localhost:4321/api/auth/callback?code=bad-code");

    const res = await GET(ctx);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("bad-code");
    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=oauth_callback_failed");
    expect(res.status).toBe(302);
  });

  it("redirects to /dashboard when exchangeCodeForSession succeeds", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
    mockedCreateClient.mockReturnValue({ auth: { exchangeCodeForSession } } as never);
    const ctx = makeContext("http://localhost:4321/api/auth/callback?code=valid-code");

    const res = await GET(ctx);

    expect(exchangeCodeForSession).toHaveBeenCalledWith("valid-code");
    expect(ctx.redirect).toHaveBeenCalledWith("/dashboard");
    expect(res.status).toBe(302);
  });
});
