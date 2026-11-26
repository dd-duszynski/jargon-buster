import type { AstroCookies } from "astro";
import { beforeEach, describe, expect, it } from "vitest";
import { createAdminClient, createClient } from "@/lib/supabase";
import { resetAstroEnvStub, setAstroEnvStub } from "@/test/astro-env-stub";

function createMockCookies(): AstroCookies {
  return {
    get: () => undefined,
    has: () => false,
    set: () => undefined,
    delete: () => undefined,
    merge: () => undefined,
    headers: () => [].values(),
  } as unknown as AstroCookies;
}

describe("Supabase client factories", () => {
  beforeEach(() => {
    resetAstroEnvStub();
  });

  it("returns null from createClient when SUPABASE_URL or SUPABASE_KEY is missing", () => {
    const headers = new Headers();
    const cookies = createMockCookies();

    expect(createClient(headers, cookies)).toBeNull();

    setAstroEnvStub({ SUPABASE_URL: "https://example.supabase.co" });
    expect(createClient(headers, cookies)).toBeNull();
  });

  it("constructs a typed session client when SUPABASE_URL and SUPABASE_KEY are set", () => {
    setAstroEnvStub({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_KEY: "anon-test-key",
    });

    const client = createClient(new Headers(), createMockCookies());
    expect(client).not.toBeNull();
  });

  it("returns null from createAdminClient when SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing", () => {
    expect(createAdminClient()).toBeNull();

    setAstroEnvStub({ SUPABASE_URL: "https://example.supabase.co" });
    expect(createAdminClient()).toBeNull();
  });

  it("constructs a typed admin client when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set", () => {
    setAstroEnvStub({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-test-key",
    });

    const admin = createAdminClient();
    expect(admin).not.toBeNull();
  });
});
