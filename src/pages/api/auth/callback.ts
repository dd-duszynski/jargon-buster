import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const GET: APIRoute = async (context) => {
  const code = new URL(context.request.url).searchParams.get("code");
  if (!code) {
    return context.redirect("/auth/signin?error=missing_code");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/auth/signin?error=oauth_callback_failed");
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return context.redirect("/auth/signin?error=oauth_callback_failed");
  }

  return context.redirect("/dashboard");
};
