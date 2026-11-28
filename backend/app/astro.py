"""Chart calculations: natal chart, today's transits, and text summaries for the oracle."""

from __future__ import annotations

import datetime as dt
from typing import Optional

from kerykeion import AstrologicalSubjectFactory, ChartDataFactory, ChartDrawer
from pydantic import BaseModel, Field

SIGNS = {
    "Ari": "Aries", "Tau": "Taurus", "Gem": "Gemini", "Can": "Cancer",
    "Leo": "Leo", "Vir": "Virgo", "Lib": "Libra", "Sco": "Scorpio",
    "Sag": "Sagittarius", "Cap": "Capricorn", "Aqu": "Aquarius", "Pis": "Pisces",
}

HOUSE_NUMBERS = {
    "First_House": 1, "Second_House": 2, "Third_House": 3, "Fourth_House": 4,
    "Fifth_House": 5, "Sixth_House": 6, "Seventh_House": 7, "Eighth_House": 8,
    "Ninth_House": 9, "Tenth_House": 10, "Eleventh_House": 11, "Twelfth_House": 12,
}

HOUSE_ATTRS = [
    "first_house", "second_house", "third_house", "fourth_house", "fifth_house", "sixth_house",
    "seventh_house", "eighth_house", "ninth_house", "tenth_house", "eleventh_house", "twelfth_house",
]

# (attribute on the subject, display name)
PLANETS = [
    ("sun", "Sun"), ("moon", "Moon"), ("mercury", "Mercury"), ("venus", "Venus"),
    ("mars", "Mars"), ("jupiter", "Jupiter"), ("saturn", "Saturn"), ("uranus", "Uranus"),
    ("neptune", "Neptune"), ("pluto", "Pluto"), ("true_north_lunar_node", "North Node"),
    ("chiron", "Chiron"),
]
ANGLES = [("ascendant", "Ascendant"), ("medium_coeli", "Midheaven")]

POINT_NAMES = {
    "True_North_Lunar_Node": "North Node", "Medium_Coeli": "Midheaven",
    "Imum_Coeli": "IC", "Ascendant": "Ascendant", "Descendant": "Descendant",
}

# Points whose position depends on the exact birth time.
TIME_SENSITIVE = {"Ascendant", "Midheaven", "Descendant", "IC"}

SLOW_PLANETS = {"Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "Chiron", "North Node"}


class Place(BaseModel):
    name: str = Field(max_length=200)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    timezone: str = Field(max_length=64)


class BirthDetails(BaseModel):
    name: Optional[str] = Field(default=None, max_length=60)
    date: dt.date
    time: Optional[dt.time] = None  # None = birth time unknown
    place: Place


def _point_name(raw: str) -> str:
    return POINT_NAMES.get(raw, raw.replace("_", " "))


def _natal_subject(birth: BirthDetails):
    t = birth.time or dt.time(12, 0)  # noon when the birth time is unknown
    return AstrologicalSubjectFactory.from_birth_data(
        name="Natal",
        year=birth.date.year, month=birth.date.month, day=birth.date.day,
        hour=t.hour, minute=t.minute,
        lng=birth.place.lng, lat=birth.place.lat, tz_str=birth.place.timezone,
        city=birth.place.name,
        online=False,
        suppress_geonames_warning=True,
    )


def _transit_subject(now: dt.datetime):
    return AstrologicalSubjectFactory.from_birth_data(
        name="Transit",
        year=now.year, month=now.month, day=now.day, hour=now.hour, minute=now.minute,
        lng=0.0, lat=51.48, tz_str="UTC",  # transiting planet positions don't depend on place
        online=False,
        suppress_geonames_warning=True,
    )


def _house_of(lon: float, cusps: list[float]) -> int:
    """Which natal house a zodiac longitude falls in."""
    for i in range(12):
        start, end = cusps[i], cusps[(i + 1) % 12]
        span = (end - start) % 360
        if (lon - start) % 360 < span:
            return i + 1
    return 1


def _placement(point, display: str, time_known: bool) -> dict:
    return {
        "name": display,
        "sign": SIGNS.get(point.sign, point.sign),
        "degree": round(point.position, 1),
        "house": HOUSE_NUMBERS.get(point.house) if time_known else None,
        "retrograde": bool(point.retrograde),
    }


def _aspect_ok(a, time_known: bool) -> bool:
    p1_angle = _point_name(a.p1_name) in TIME_SENSITIVE
    p2_angle = _point_name(a.p2_name) in TIME_SENSITIVE
    if p1_angle and p2_angle:
        return False  # e.g. Ascendant square Midheaven is geometry, not meaning
    if time_known:
        return True
    return not p1_angle and not p2_angle


def calculate(birth: BirthDetails, include_wheel: bool = True) -> dict:
    """Natal chart + current transits as plain data (used by the UI and the oracle)."""
    time_known = birth.time is not None
    natal = _natal_subject(birth)
    natal_data = ChartDataFactory.create_natal_chart_data(natal)

    placements = [_placement(getattr(natal, attr), name, time_known) for attr, name in PLANETS]
    angles = [_placement(getattr(natal, attr), name, True) for attr, name in ANGLES] if time_known else []

    natal_aspects = sorted(
        (
            {
                "p1": _point_name(a.p1_name), "aspect": a.aspect, "p2": _point_name(a.p2_name),
                "orb": round(abs(a.orbit), 1),
            }
            for a in natal_data.aspects
            if _aspect_ok(a, time_known)
        ),
        key=lambda a: a["orb"],
    )

    # --- Transits (now) ---
    now = dt.datetime.now(dt.timezone.utc)
    transit = _transit_subject(now)
    transit_data = ChartDataFactory.create_transit_chart_data(natal_subject=natal, transit_subject=transit)
    cusps = [getattr(natal, h).abs_pos for h in HOUSE_ATTRS]

    transit_positions = []
    for attr, name in PLANETS:
        p = getattr(transit, attr)
        entry = _placement(p, name, False)
        if time_known:
            entry["natal_house"] = _house_of(p.abs_pos, cusps)
        transit_positions.append(entry)

    transit_aspects = []
    for a in transit_data.aspects:
        if a.p1_owner == "Transit":
            t_name, n_name = a.p1_name, a.p2_name
        else:
            t_name, n_name = a.p2_name, a.p1_name
        t_name, n_name = _point_name(t_name), _point_name(n_name)
        if not time_known and n_name in TIME_SENSITIVE:
            continue
        if t_name in TIME_SENSITIVE:
            continue
        transit_aspects.append({
            "transit": t_name, "aspect": a.aspect, "natal": n_name,
            "orb": round(abs(a.orbit), 1), "applying": a.aspect_movement == "Applying",
        })
    # Slow-moving transits shape longer chapters of life; list them first.
    transit_aspects.sort(key=lambda a: (a["transit"] not in SLOW_PLANETS, a["orb"]))

    sun, moon = natal.sun, natal.moon
    result = {
        "name": birth.name,
        "time_known": time_known,
        "big_three": {
            "sun": SIGNS.get(sun.sign, sun.sign),
            "moon": SIGNS.get(moon.sign, moon.sign),
            "rising": SIGNS.get(natal.ascendant.sign, natal.ascendant.sign) if time_known else None,
        },
        "placements": placements,
        "angles": angles,
        "aspects": natal_aspects,
        "elements": {
            "fire": natal_data.element_distribution.fire_percentage,
            "earth": natal_data.element_distribution.earth_percentage,
            "air": natal_data.element_distribution.air_percentage,
            "water": natal_data.element_distribution.water_percentage,
        },
        "transits": {
            "as_of": now.strftime("%Y-%m-%d"),
            "positions": transit_positions,
            "aspects": transit_aspects,
        },
        "moon_phase": transit.lunar_phase.moon_phase_name if transit.lunar_phase else None,
    }
    if include_wheel and time_known:
        result["wheel_svg"] = ChartDrawer(natal_data, theme="dark").generate_wheel_only_svg_string()
    return result


def _fmt_placement(p: dict) -> str:
    s = f"{p['name']} in {p['sign']} {p['degree']}°"
    if p.get("house"):
        s += f", house {p['house']}"
    if p.get("retrograde"):
        s += ", retrograde"
    return s


def chart_for_prompt(chart: dict) -> str:
    """Compact text version of the chart for the oracle's context."""
    lines = []
    lines.append(f"Name: {chart['name']}" if chart.get("name") else "Name: (not given)")
    if not chart["time_known"]:
        lines.append(
            "Birth time: UNKNOWN. Houses, Rising sign and Midheaven cannot be known; "
            "the Moon's degree may be off by several degrees. Do not mention houses or Rising sign."
        )
    b3 = chart["big_three"]
    lines.append(f"Big Three: Sun {b3['sun']}, Moon {b3['moon']}" + (f", Rising {b3['rising']}" if b3["rising"] else ""))

    lines.append("\nNatal placements:")
    lines += [f"- {_fmt_placement(p)}" for p in chart["placements"] + chart["angles"]]

    lines.append("\nNatal aspects (tightest first):")
    lines += [f"- {a['p1']} {a['aspect']} {a['p2']} (orb {a['orb']}°)" for a in chart["aspects"][:15]]

    e = chart["elements"]
    lines.append(f"\nElement balance: fire {e['fire']}%, earth {e['earth']}%, air {e['air']}%, water {e['water']}%")

    tr = chart["transits"]
    lines.append(f"\nCurrent sky ({tr['as_of']}, UTC):")
    if chart.get("moon_phase"):
        lines.append(f"- Moon phase: {chart['moon_phase']}")
    for p in tr["positions"]:
        s = f"- Transiting {p['name']} in {p['sign']} {p['degree']}°"
        if p.get("natal_house"):
            s += f", moving through natal house {p['natal_house']}"
        if p["retrograde"]:
            s += ", retrograde"
        lines.append(s)

    lines.append("\nTransits to the natal chart (slow planets first):")
    for a in tr["aspects"][:15]:
        motion = "applying" if a["applying"] else "separating"
        lines.append(f"- Transiting {a['transit']} {a['aspect']} natal {a['natal']} (orb {a['orb']}°, {motion})")
    if not tr["aspects"]:
        lines.append("- No major transits within orb today.")
    return "\n".join(lines)
