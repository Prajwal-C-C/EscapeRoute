import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lon = Number(request.nextUrl.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: "A valid latitude and longitude are required." }, { status: 400 });
  }
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Reverse geocoding is not configured." }, { status: 503 });

  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("apiKey", apiKey);

  try {
    const response = await fetch(url, { next: { revalidate: 300 } });
    if (!response.ok) return NextResponse.json({ error: response.status === 429 ? "Geoapify quota exceeded." : "Reverse geocoding provider is unavailable." }, { status: response.status === 429 ? 429 : 502 });
    const data = await response.json() as { features?: Array<{ properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }> };
    const feature = data.features?.[0];
    const properties = feature?.properties ?? {};
    const coordinates = feature?.geometry?.coordinates;
    if (!coordinates) return NextResponse.json({ error: "No location was returned for these coordinates." }, { status: 404 });
    return NextResponse.json({
      name: typeof properties.name === "string" ? properties.name : typeof properties.formatted === "string" ? properties.formatted : "Selected location",
      formatted: typeof properties.formatted === "string" ? properties.formatted : "Address unavailable",
      lat: coordinates[1],
      lon: coordinates[0],
    });
  } catch {
    return NextResponse.json({ error: "Reverse geocoding failed." }, { status: 502 });
  }
}
