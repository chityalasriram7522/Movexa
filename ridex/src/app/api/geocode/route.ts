import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { auth } from "@/auth";

interface GeoResult {
  formatted: string;
  lat: number;
  lon: number;
  country_code?: string;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const mode = req.nextUrl.searchParams.get("mode") || "autocomplete";
    const apiKey = (
      process.env.GEOAPIFY_API_KEY ||
      process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY ||
      ""
    ).trim();

    if (mode === "reverse") {
      const lat = Number(req.nextUrl.searchParams.get("lat"));
      const lon = Number(req.nextUrl.searchParams.get("lon"));

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        return NextResponse.json(
          { message: "Valid lat and lon are required" },
          { status: 400 }
        );
      }

      if (apiKey.length >= 20) {
        try {
          const { data } = await axios.get(
            `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&apiKey=${apiKey}`,
            { timeout: 5000 }
          );
          const props = data?.features?.[0]?.properties;
          if (props?.formatted) {
            return NextResponse.json({
              formatted: props.formatted,
              lat,
              lon,
              country_code: props.country_code || "in",
            });
          }
        } catch {
          // fall back to Nominatim
        }
      }

      try {
        const { data } = await axios.get(
          `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lon}`,
          {
            headers: { "User-Agent": "MovexaApp/1.0" },
            timeout: 6000,
          }
        );
        return NextResponse.json({
          formatted:
            data?.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
          lat,
          lon,
          country_code: data?.address?.country_code || "in",
        });
      } catch {
        return NextResponse.json({
          formatted: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
          lat,
          lon,
          country_code: "in",
        });
      }
    }

    // Autocomplete mode
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    const country = (req.nextUrl.searchParams.get("country") || "")
      .toLowerCase()
      .trim();

    if (q.length < 2) {
      return NextResponse.json({ suggestions: [] });
    }

    if (apiKey.length >= 20) {
      try {
        const countryFilter = country ? `&filter=countrycode:${country}` : "";
        const { data } = await axios.get(
          `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
            q
          )}${countryFilter}&limit=5&apiKey=${apiKey}`,
          { timeout: 5000 }
        );
        const suggestions: GeoResult[] = (data?.features || [])
          .map((f: { properties: GeoResult }) => ({
            formatted: f.properties.formatted,
            lat: Number(f.properties.lat),
            lon: Number(f.properties.lon),
            country_code: f.properties.country_code,
          }))
          .filter((item: GeoResult) => item.formatted);

        if (suggestions.length > 0) {
          return NextResponse.json({ suggestions });
        }
      } catch {
        // fall back to Nominatim
      }
    }

    const countryParam = country ? `&countrycodes=${encodeURIComponent(country)}` : "";
    const { data } = await axios.get(
      `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=5${countryParam}&q=${encodeURIComponent(
        q
      )}`,
      {
        headers: { "User-Agent": "MovexaApp/1.0" },
        timeout: 6000,
      }
    );

    const suggestions: GeoResult[] = (Array.isArray(data) ? data : []).map(
      (item: {
        display_name: string;
        lat: string;
        lon: string;
        address?: { country_code?: string };
      }) => ({
        formatted: item.display_name,
        lat: Number(item.lat),
        lon: Number(item.lon),
        country_code: item.address?.country_code,
      })
    );

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error("GET /api/geocode error:", error);
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}
