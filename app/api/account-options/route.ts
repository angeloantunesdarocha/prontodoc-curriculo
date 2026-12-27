export const dynamic = "force-dynamic";
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  try {
    if (!url || !key) throw Error();
    const r = await fetch(url + "/auth/v1/settings", {
      headers: { apikey: key },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!r.ok) throw Error();
    const { external } = await r.json();
    const previewOnly = process.env.VERCEL_ENV === "preview" &&
      process.env.VERCEL_GIT_COMMIT_REF === "test/entrevista-avaliacao-preview";
    return Response.json(
      {
        email: external.email === true,
        google: external.google === true,
        ...(previewOnly ? { previewOnly: true } : {}),
      },
      { headers: { "Cache-Control": "private,no-store" } },
    );
  } catch {
    return Response.json({ email: false, google: false }, { status: 503 });
  }
}
