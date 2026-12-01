import { NextRequest, NextResponse } from "next/server";

const rateLimits = new Map<string, { count: number; resetAt: number }>();

function isLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateLimits.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 60;
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (isLimited(ip)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2 || q.length > 200) {
    return NextResponse.json({ error: "Search query must be between 2 and 200 characters." }, { status: 400 });
  }

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Location search is not configured." }, { status: 503 });

  const limit = Math.min(10, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 10)));
  const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  url.searchParams.set("text", q);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("apiKey", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 300 } });
    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      return NextResponse.json({ error: response.status === 429 ? "Geoapify quota exceeded." : "Location search provider is unavailable." }, { status });
    }
    const data = await response.json() as { features?: Array<{ properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }> };
    const suggestions = (data.features ?? []).flatMap((feature, index) => {
      const properties = feature.properties ?? {};
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || typeof coordinates[0] !== "number" || typeof coordinates[1] !== "number") return [];
      const name = typeof properties.name === "string" ? properties.name : typeof properties.formatted === "string" ? properties.formatted : q;
      return [{
        id: String(properties.place_id ?? properties.osm_id ?? `${coordinates[1]}_${coordinates[0]}_${index}`),
        name,
        formatted: typeof properties.formatted === "string" ? properties.formatted : name,
        lat: coordinates[1],
        lon: coordinates[0],
        category: typeof properties.category === "string" ? properties.category : typeof properties.result_type === "string" ? properties.result_type : undefined,
      }];
    });
    return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Location search failed." }, { status: 502 });
  }
}
