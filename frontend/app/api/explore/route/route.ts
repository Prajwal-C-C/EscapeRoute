import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const startLat = Number(request.nextUrl.searchParams.get("startLat"));
  const startLon = Number(request.nextUrl.searchParams.get("startLon"));
  const endLat = Number(request.nextUrl.searchParams.get("endLat"));
  const endLon = Number(request.nextUrl.searchParams.get("endLon"));
  const mode = request.nextUrl.searchParams.get("mode") || "drive";

  const coordinates = [startLat, startLon, endLat, endLon];
  if (coordinates.some((value) => !Number.isFinite(value))) return NextResponse.json({ error: "Valid start and end coordinates are required." }, { status: 400 });
  if (startLat < -90 || startLat > 90 || endLat < -90 || endLat > 90 || startLon < -180 || startLon > 180 || endLon < -180 || endLon > 180) {
    return NextResponse.json({ error: "Route coordinates are outside valid geographic ranges." }, { status: 400 });
  }
  const modeMap: Record<string, string> = { drive: "drive", walking: "walk", walk: "walk", cycling: "bicycle", cycle: "bicycle", bicycle: "bicycle" };
  const providerMode = modeMap[mode];
  if (!providerMode) return NextResponse.json({ error: "Mode must be drive, walking, or cycling." }, { status: 400 });

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Routing is not configured." }, { status: 503 });

  const url = new URL("https://api.geoapify.com/v1/routing");
  url.searchParams.set("waypoints", `${startLat},${startLon}|${endLat},${endLon}`);
  url.searchParams.set("mode", providerMode);
  url.searchParams.set("format", "geojson");
  url.searchParams.set("units", "metric");
  url.searchParams.set("apiKey", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 60 } });
    if (!response.ok) return NextResponse.json({ error: response.status === 429 ? "Geoapify quota exceeded." : "Routing provider is unavailable." }, { status: response.status === 429 ? 429 : 502 });
    const data = await response.json() as {
      features?: Array<{
        geometry?: GeoJSON.Geometry;
        properties?: {
          distance?: number;
          time?: number;
          legs?: Array<{
            steps?: Array<{
              instruction?: { text?: string };
              distance?: number;
              time?: number;
            }>;
          }>;
        };
      }>;
    };
    const feature = data.features?.[0];
    const properties = feature?.properties;
    const geometry = feature?.geometry;
    if (!geometry || typeof properties?.distance !== "number" || typeof properties?.time !== "number") {
      return NextResponse.json({ error: "No usable route was returned." }, { status: 404 });
    }
    const instructions = (properties.legs ?? []).flatMap((leg) =>
      (leg.steps ?? []).flatMap((step) => {
        const text = step.instruction?.text;
        return typeof text === "string" && text.trim() ? [{ text: text.trim(), distance: step.distance, time: step.time }] : [];
      })
    );
    return NextResponse.json({
      geometry,
      distance: properties.distance,
      duration: properties.time,
      instructions,
    }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return NextResponse.json({ error: "Routing request failed." }, { status: 502 });
  }
}
