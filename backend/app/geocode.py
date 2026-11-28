"""City search via the free Open-Meteo geocoding API (no API key; includes IANA time zone)."""

import httpx

GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"


async def search_places(query: str, limit: int = 6) -> list[dict]:
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.get(
            GEOCODE_URL,
            params={"name": query, "count": limit, "language": "en", "format": "json"},
        )
        resp.raise_for_status()
        data = resp.json()

    places = []
    for r in data.get("results", []):
        if not r.get("timezone"):
            continue
        label = ", ".join(x for x in (r.get("name"), r.get("admin1"), r.get("country")) if x)
        places.append({
            "name": label,
            "lat": r["latitude"],
            "lng": r["longitude"],
            "timezone": r["timezone"],
        })
    return places
