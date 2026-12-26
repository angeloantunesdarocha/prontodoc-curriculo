import { verified } from "../../../lib/access";
export async function GET(req: Request) {
  try {
    return Response.json(
      { plans: await verified(req) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { plans: [], error: "Consulta indisponível" },
      { status: 503 },
    );
  }
}
