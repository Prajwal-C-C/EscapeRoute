import { NextRequest, NextResponse } from "next/server";

const CATEGORY_MAP: Record<string, string> = {
  attractions: "tourism.attraction",
  waterfalls: "natural.water",
  restaurants: "catering.restaurant",
  hotels: "accommodation.hotel",
  parks: "leisure.park",
  museums: "entertainment.museum",
  shopping: "commercial.shopping_mall",
  fuel: "commercial.fuel",
};

export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lon = Number(request.nextUrl.searchParams.get("lon"));
  const radius = Math.min(50_000, Math.max(100, Number(request.nextUrl.searchParams.get("radius") || 5_000)));
  const limit = Math.min(50, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 20)));
  const categoriesParam = request.nextUrl.searchParams.get("categories") || "tourism.attraction";
  const categories = categoriesParam.split(",").map((value) => CATEGORY_MAP[value.trim()] || value.trim()).filter(Boolean).join(",");

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: "A valid latitude and longitude are required." }, { status: 400 });
  }
  if (!categories) return NextResponse.json({ error: "At least one place category is required." }, { status: 400 });

  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Places search is not configured." }, { status: 503 });

  const url = new URL("https://api.geoapify.com/v2/places");
  url.searchParams.set("categories", categories);
  url.searchParams.set("filter", `circle:${lon},${lat},${radius}`);
  url.searchParams.set("bias", `proximity:${lon},${lat}`);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("apiKey", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 300 } });
    if (!response.ok) {
      return NextResponse.json({ error: response.status === 429 ? "Geoapify quota exceeded." : "Nearby places provider is unavailable." }, { status: response.status === 429 ? 429 : 502 });
    }
    const data = await response.json() as { features?: Array<{ properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }> };
    const places = (data.features ?? []).flatMap((feature, index) => {
      const properties = feature.properties ?? {};
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || typeof coordinates[0] !== "number" || typeof coordinates[1] !== "number") return [];
      const name = typeof properties.name === "string" && properties.name.trim() ? properties.name : "Unnamed place";
      const address = typeof properties.formatted === "string" ? properties.formatted : typeof properties.address_line2 === "string" ? properties.address_line2 : typeof properties.address_line1 === "string" ? properties.address_line1 : "Address unavailable";
      const category = typeof properties.categories === "string" ? properties.categories : typeof properties.category === "string" ? properties.category : categories.split(",")[0];
      return [{
        id: String(properties.place_id ?? properties.osm_id ?? `${coordinates[1]}_${coordinates[0]}_${index}`),
        name,
        address,
        lat: coordinates[1],
        lon: coordinates[0],
        category,
        distance: typeof properties.distance === "number" ? properties.distance : undefined,
      }];
    });
    return NextResponse.json({ places }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Nearby places request failed." }, { status: 502 });
  }
}
