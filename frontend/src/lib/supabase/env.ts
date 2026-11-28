export function getSupabaseEnv() {
  // Next.js only inlines literal `process.env.NEXT_PUBLIC_*` references into
  // browser bundles. Dynamic lookups (e.g. process.env[name]) are not inlined,
  // which leaves the browser Supabase client without its URL/key on deploy.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL. Add it to frontend/.env.local and Vercel.",
    );
  }

  if (!key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY. Add it to frontend/.env.local and Vercel.",
    );
  }

  return { url, key };
}
