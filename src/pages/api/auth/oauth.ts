import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { createClient } from "@/lib/supabase";

const oauthProviderSchema = z.enum(["google", "github"]);

async function extractProvider(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      return body.provider;
    } catch {
      return undefined;
    }
  }

  try {
    const form = await request.formData();
    return form.get("provider");
  } catch {
    return undefined;
  }
}

export const POST: APIRoute = async (context) => {
  const rawProvider = await extractProvider(context.request);
  const parsed = oauthProviderSchema.safeParse(rawProvider);
  if (!parsed.success) {
    return context.redirect("/auth/signin?error=oauth_failed");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/auth/signin?error=oauth_failed");
  }

  const redirectTo = new URL("/api/auth/callback", context.request.url).toString();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: parsed.data,
    options: { redirectTo },
  });

  if (error || !data.url) {
    return context.redirect("/auth/signin?error=oauth_failed");
  }

  return context.redirect(data.url, 302);
};
