export let SUPABASE_URL: string | undefined = undefined;
export let SUPABASE_KEY: string | undefined = undefined;
export let SUPABASE_SERVICE_ROLE_KEY: string | undefined = undefined;
export let GEMINI_API_KEY: string | undefined = undefined;
export let GEMINI_MODEL = "gemini-2.5-flash";
export let GEMINI_TIMEOUT_MS = 8000;

export function setAstroEnvStub(
  overrides: Partial<{
    SUPABASE_URL: string | undefined;
    SUPABASE_KEY: string | undefined;
    SUPABASE_SERVICE_ROLE_KEY: string | undefined;
    GEMINI_API_KEY: string | undefined;
    GEMINI_MODEL: string;
    GEMINI_TIMEOUT_MS: number;
  }>,
): void {
  if ("SUPABASE_URL" in overrides) SUPABASE_URL = overrides.SUPABASE_URL;
  if ("SUPABASE_KEY" in overrides) SUPABASE_KEY = overrides.SUPABASE_KEY;
  if ("SUPABASE_SERVICE_ROLE_KEY" in overrides) SUPABASE_SERVICE_ROLE_KEY = overrides.SUPABASE_SERVICE_ROLE_KEY;
  if ("GEMINI_API_KEY" in overrides) GEMINI_API_KEY = overrides.GEMINI_API_KEY;
  if (overrides.GEMINI_MODEL !== undefined) GEMINI_MODEL = overrides.GEMINI_MODEL;
  if (overrides.GEMINI_TIMEOUT_MS !== undefined) GEMINI_TIMEOUT_MS = overrides.GEMINI_TIMEOUT_MS;
}

export function resetAstroEnvStub(): void {
  SUPABASE_URL = undefined;
  SUPABASE_KEY = undefined;
  SUPABASE_SERVICE_ROLE_KEY = undefined;
  GEMINI_API_KEY = undefined;
  GEMINI_MODEL = "gemini-2.5-flash";
  GEMINI_TIMEOUT_MS = 8000;
}
