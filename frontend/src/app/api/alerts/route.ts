import { getAlertsData } from "@/lib/data/alerts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getAlertsData();
    return Response.json({ alerts: data.alerts });
  } catch {
    return Response.json({ alerts: [] });
  }
}
