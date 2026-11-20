import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; email: string | null };

/**
 * The one place the server establishes identity. `getClaims()` verifies the JWT
 * (signature + expiry), so the result is safe to use for authorisation.
 * Deduplicated per request with React `cache`.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) redirect("/sign-in");
  return { id: sub, email: (data.claims.email as string | undefined) ?? null };
});
