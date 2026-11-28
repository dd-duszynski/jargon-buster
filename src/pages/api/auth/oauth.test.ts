import { describe, it, expect, vi, beforeEach } from "vitest";
import type { APIContext } from "astro";
import { POST } from "./oauth";
import { createClient } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  createClient: vi.fn(),
}));

const mockedCreateClient = vi.mocked(createClient);

function makeContext(request: Request) {
  const redirect = vi.fn<(url: string, status?: number) => Response>(
    (url, status = 302) => new Response(null, { status, headers: { Location: url } }),
  );
  return {
    request,
    cookies: {} as APIContext["cookies"],
    redirect,
  } as unknown as APIContext & { redirect: ReturnType<typeof vi.fn> };
}

describe("POST /api/auth/oauth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to provider URL on valid formData provider", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({
      data: { url: "https://accounts.google.com/o/oauth2/auth" },
      error: null,
    });
    mockedCreateClient.mockReturnValue({ auth: { signInWithOAuth } } as never);

    const formData = new FormData();
    formData.set("provider", "google");
    const request = new Request("http://localhost:4321/api/auth/oauth", {
      method: "POST",
      body: formData,
    });
    const ctx = makeContext(request);

    const res = await POST(ctx);

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "http://localhost:4321/api/auth/callback" },
    });
    expect(ctx.redirect).toHaveBeenCalledWith("https://accounts.google.com/o/oauth2/auth", 302);
    expect(res.status).toBe(302);
  });

  it("supports JSON body fallback for github provider", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({
      data: { url: "https://github.com/login/oauth/authorize" },
      error: null,
    });
    mockedCreateClient.mockReturnValue({ auth: { signInWithOAuth } } as never);

    const request = new Request("http://localhost:4321/api/auth/oauth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: "github" }),
    });
    const ctx = makeContext(request);

    const res = await POST(ctx);

    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "github",
      options: { redirectTo: "http://localhost:4321/api/auth/callback" },
    });
    expect(ctx.redirect).toHaveBeenCalledWith("https://github.com/login/oauth/authorize", 302);
    expect(res.status).toBe(302);
  });

  it("redirects to /auth/signin?error=oauth_failed for invalid provider", async () => {
    const formData = new FormData();
    formData.set("provider", "facebook");
    const request = new Request("http://localhost:4321/api/auth/oauth", {
      method: "POST",
      body: formData,
    });
    const ctx = makeContext(request);

    const res = await POST(ctx);

    expect(mockedCreateClient).not.toHaveBeenCalled();
    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=oauth_failed");
    expect(res.status).toBe(302);
  });

  it("redirects to /auth/signin?error=oauth_failed when Supabase is not configured", async () => {
    mockedCreateClient.mockReturnValue(null);

    const formData = new FormData();
    formData.set("provider", "google");
    const request = new Request("http://localhost:4321/api/auth/oauth", {
      method: "POST",
      body: formData,
    });
    const ctx = makeContext(request);

    const res = await POST(ctx);

    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=oauth_failed");
    expect(res.status).toBe(302);
  });

  it("redirects to /auth/signin?error=oauth_failed when signInWithOAuth returns error or missing url", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({
      data: { url: null },
      error: { message: "OAuth error" },
    });
    mockedCreateClient.mockReturnValue({ auth: { signInWithOAuth } } as never);

    const formData = new FormData();
    formData.set("provider", "google");
    const request = new Request("http://localhost:4321/api/auth/oauth", {
      method: "POST",
      body: formData,
    });
    const ctx = makeContext(request);

    const res = await POST(ctx);

    expect(ctx.redirect).toHaveBeenCalledWith("/auth/signin?error=oauth_failed");
    expect(res.status).toBe(302);
  });
});
