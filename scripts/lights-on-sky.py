#!/usr/bin/env python3
"""Lights On's night sky (E-212): writes games/lights-on/assets/sky-data.js, the only sky data the game has (it asks no
service). Run with a folder holding these files of d3-celestial (https://github.com/ofrohn/d3-celestial, BSD 3-Clause,
Copyright (c) 2015 Olaf Frohn; the notice is in docs/lights-on-sky-licence.md and in the data file):
  data/stars.6.json, data/starnames.json, data/constellations.lines.json, data/constellations.json
with two more star tables (E-214), of which only the numbers named here are taken, matched by catalogue number:
  bsc5-all.json: the Yale Bright Star Catalogue as JSON (https://github.com/brettonw/YaleBrightStarCatalog, MIT); taken:
    the spectral type, which gives a star's colour and kind ("orange giant")
  stars-bright-v5.tsc1 from the npm package star-catalog-lite 1.3.1; taken: Hipparcos number and parallax, measured by
    ESA's Hipparcos and Gaia missions (each record says which); none of its names, which have another licence
and with the time zone database's zone.tab and tzdata.zi (public domain), by default from /usr/share/zoneinfo.

  python3 scripts/lights-on-sky.py <dir with these files> [zoneinfo dir]

Taken: positions (J2000), magnitudes, colours and Bayer letters; the lines and Latin names of the constellations below.
Proper names are only those the IAU lists (NAMES). A distance is told only where it is known well: a parallax of at least
MIN_PARALLAX, so that an error of one thousandth of an arc second (Hipparcos' for single bright stars is mostly below that)
makes it wrong by 10 % at most. The others have none, except a few well-known stars whose rounded distance is written by hand.
"""
import json, math, os, re, struct, sys

SRC, ZONES = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "/usr/share/zoneinfo"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "games", "lights-on", "assets", "sky-data.js")
MIN_PARALLAX = 10  # thousandths of an arc second: 326 light years
BRIGHT = 3.0  # every star at least this bright, and every star a line needs
CONS = """Ari Tau Gem Cnc Leo Vir Lib Sco Sgr Cap Aqr Psc Ori CMa CMi UMa UMi Cas Cep Cyg Lyr Aql Peg And Per Aur Boo CrB Her Oph
Dra Del Crv Cen Cru Car Cet Gru""".split()
NAMES = set("""Sirius Canopus Arcturus Vega Capella Rigel Procyon Achernar Betelgeuse Hadar Altair Acrux Aldebaran Spica Antares Pollux Fomalhaut
Mimosa Deneb Regulus Adhara Castor Gacrux Shaula Bellatrix Elnath Miaplacidus Alnilam Alnitak Alioth Mirfak Dubhe Wezen Alkaid Avior
Sargas Menkalinan Atria Alhena Alsephina Peacock Polaris Mirzam Alphard Hamal Algieba Diphda Nunki Menkent Alpheratz Mirach Saiph Kochab
Tiaki Rasalhague Algol Almach Denebola Naos Aspidiske Alphecca Suhail Mizar Sadr Eltanin Mintaka Caph Dschubba Larawag Merak Izar Enif
Ankaa Phecda Sabik Scheat Aludra Alderamin Markeb Aljanah Markab Menkar Zosma Acrab Arneb Ascella Zubeneschamali Unukalhai Sheratan Phact
Kraz Ruchbah Muphrid Hassaleh Lesath Tarazed Athebyne Porrima Cebalrai Kornephoros Rastaban Nihal Algenib Tureis Alcyone Vindemiatrix
Tejat Sadalsuud Sadalmelik Zaurak Pherkad Albireo Sulafat Sheliak Megrez Thuban Errai Zubenelgenubi Segin Mebsuta Propus Wasat Gomeisa
Alnasl Albaldah Algorab Megrez Meissa Cursa Alfirk Mothallah Acamar Tania Talitha Alula Rotanev Sualocin""".split())
RENAME = {"Shedar": "Schedar", "Kaus Australis": "Kaus Australis", "Kaus Media": "Kaus Media", "Rigil Kentaurus": "Rigil Kentaurus", "Cor Caroli": "Cor Caroli", "Deneb Algedi": "Deneb Algedi"}
# light years (rounded), one short fact
ABOUT = {
    "Sirius": (8.6, "The brightest star of the night sky."),
    "Canopus": (310, "The second brightest star of the night sky."),
    "Arcturus": (37, "The brightest star of the northern half of the sky."),
    "Rigil Kentaurus": (4.4, "Alpha Centauri: the nearest stars to the Sun."),
    "Vega": (25, "In about 12,000 years it will be the north star."),
    "Capella": (43, "It looks like one star, but two giants circle each other."),
    "Rigel": (860, "One of Orion's feet."),
    "Procyon": (11.5, "The name means “before the dog”: it rises before Sirius."),
    "Achernar": (140, "It spins so fast that it is clearly flattened."),
    "Betelgeuse": (None, "One day it will explode as a supernova."),
    "Hadar": (390, None),
    "Altair": (17, "It turns once in about nine hours; the Sun takes weeks."),
    "Acrux": (320, "The foot of the Southern Cross."),
    "Aldebaran": (65, "The eye of the Bull."),
    "Spica": (250, "Two hot stars, very close together."),
    "Antares": (550, "The name means “rival of Mars”."),
    "Pollux": (34, "One of the Twins."),
    "Fomalhaut": (25, "A ring of dust surrounds it."),
    "Deneb": (None, "Very far away, and one of the most luminous stars we can see."),
    "Mimosa": (280, "A corner of the Southern Cross."),
    "Regulus": (79, "The heart of the Lion."),
    "Castor": (51, "Six stars that look like one."),
    "Gacrux": (89, "The top of the Southern Cross."),
    "Bellatrix": (250, "One of Orion's shoulders."),
    "Elnath": (134, "The tip of one of the Bull's horns."),
    "Polaris": (430, "The north star: the northern sky turns around it."),
    "Algol": (90, "Every 2.9 days it dims for some hours: a fainter star passes in front of it."),
    "Mizar": (83, "Good eyes see its faint neighbour Alcor beside it."),
    "Dubhe": (123, "With Merak it points to the north star."),
    "Merak": (80, "With Dubhe it points to the north star."),
    "Alphard": (180, None), "Alioth": (83, None), "Phecda": (83, None), "Alkaid": (104, "The end of the Great Bear's tail."), "Hamal": (66, None), "Diphda": (96, None),
    "Alpheratz": (97, None), "Mirach": (200, None), "Denebola": (36, "The tail of the Lion."), "Rasalhague": (49, None), "Alphecca": (75, "The jewel in the Northern Crown."),
    "Caph": (55, None), "Algieba": (130, None), "Schedar": (230, None),
}
# name, right ascension, declination (degrees, J2000), magnitude, what it is, light years, fact
DEEP = [
    ("Andromeda Galaxy", 10.685, 41.269, 3.4, "Galaxy", 2500000, "The farthest thing most people can see with the naked eye."),
    ("Triangulum Galaxy", 23.462, 30.660, 5.7, "Galaxy", 2700000, None),
    ("Large Magellanic Cloud", 80.89, -69.76, 0.9, "Galaxy", 160000, "A small companion of the Milky Way."),
    ("Small Magellanic Cloud", 13.19, -72.83, 2.7, "Galaxy", 200000, "A small companion of the Milky Way."),
    ("Pleiades", 56.75, 24.12, 1.6, "Star cluster", 440, "The Seven Sisters, a cluster of young stars."),
    ("Beehive Cluster", 130.1, 19.67, 3.7, "Star cluster", 580, None),
    ("Double Cluster", 34.75, 57.13, 3.7, "Star clusters", 7500, "Two star clusters side by side."),
    ("Hercules Cluster", 250.42, 36.46, 5.8, "Globular cluster", 23000, "A ball of several hundred thousand stars."),
    ("Omega Centauri", 201.70, -47.48, 3.9, "Globular cluster", 17000, "The largest globular cluster of the Milky Way."),
    ("Orion Nebula", 83.82, -5.39, 4.0, "Nebula", 1300, "A cloud of gas where stars are being born."),
    ("Carina Nebula", 161.26, -59.87, 1.0, "Nebula", 8500, "A cloud of gas where stars are being born."),
]


def load(f):
    return json.load(open(os.path.join(SRC, f), encoding="utf-8"))


HUES = {"W": "Blue", "O": "Blue", "B": "Blue-white", "A": "White", "F": "Yellow-white", "G": "Yellow", "K": "Orange", "M": "Red", "C": "Red", "S": "Red"}
KINDS = [("Ia", "supergiant"), ("Ib", "supergiant"), ("III", "giant"), ("II", "bright giant"), ("IV", "subgiant"), ("I", "supergiant"), ("V", "main-sequence star")]


def kind(spectral):
    """'K1.5IIIFe-0.5' -> 'Orange giant'. Of a pair written as one, the brighter star comes first; without a class: 'Orange star'."""
    m = re.match(r"\s*(?:g|c|d(?=[A-Z]))?(D|[WOBAFGKMCS])", spectral)
    if not m:
        return None
    if m[1] == "D":
        return "White dwarf"
    first = re.split(r"/|\+\s*(?=[a-z]*[OBAFGKMW]\d?)", spectral)[0]
    size = re.search(r"(Iab|Ia|Ib|III|II|IV|I|V)", first[m.end():])
    return f"{HUES[m[1]]} {next(w for k, w in KINDS if size[1].startswith(k)) if size else 'star'}"


def kinds():
    out = {}
    for s in load("bsc5-all.json"):
        if s.get("HD") and s.get("SpType"):
            out.setdefault(int(s["HD"]), kind(s["SpType"]))
    return out


def parallaxes():
    """Hipparcos number -> parallax in thousandths of an arc second, where the record's own flags say that it was measured."""
    with open(os.path.join(SRC, "stars-bright-v5.tsc1"), "rb") as f:
        b = f.read()
    assert b[:4] == b"TSC1" and struct.unpack_from("<I", b, 4)[0] == 1
    count, start, out = struct.unpack_from("<I", b, 12)[0], struct.unpack_from("<Q", b, 20)[0], {}
    for i in range(count):
        o = start + i * 92
        hip, plx, (source, flags) = struct.unpack_from("<I", b, o + 16)[0], struct.unpack_from("<d", b, o + 60)[0], struct.unpack_from("<HH", b, o + 88)
        if hip and flags & 32 and source in (1, 2) and math.isfinite(plx):  # Gaia DR3 or Hipparcos
            out[hip] = plx
    return out


def rounded(ly):
    """Two figures, as well as it is known: 36.7 -> 37, 134 -> 130."""
    k = 10 ** (math.floor(math.log10(ly)) - 1)
    return round(round(ly / k) * k, 1)


def sky():
    names, kind_of, plx = load("starnames.json"), kinds(), parallaxes()
    stars = {s["id"]: (s["geometry"]["coordinates"], s["properties"]) for s in load("stars.6.json")["features"]}
    latin = {c["id"]: c["properties"]["la"] or c["properties"]["name"] for c in load("constellations.json")["features"]}
    lines, use = {}, {i for i, (_, p) in stars.items() if p["mag"] <= BRIGHT}

    def nearest(ra, dec):
        def gap(i):
            (r, d), _ = stars[i]
            return math.hypot(d - dec, ((r - ra + 180) % 360 - 180) * math.cos(math.radians(dec)))
        i = min(stars, key=gap)
        return i if gap(i) < 0.5 else None  # one point has no star here: Mira, which is often too faint to see
    for c in load("constellations.lines.json")["features"]:
        if c["id"] in CONS:
            lines.setdefault(c["id"], []).extend([[i for p in l if (i := nearest(*p)) is not None] for l in c["geometry"]["coordinates"]])
    for ls in lines.values():
        for l in ls:
            use.update(l)
    for c, ls in lines.items():  # a star the name list lacks belongs to the constellation whose line needs it
        for i in {i for l in ls for i in l}:
            names.setdefault(str(i), {"name": "", "bayer": "", "flam": "", "c": c})
    use = [i for i in sorted(use, key=lambda i: stars[i][1]["mag"]) if names[str(i)]["name"] != "Toliman"]  # too near Rigil Kentaurus to tell apart
    at = {i: k for k, i in enumerate(use)}
    types, far = [], []
    seen, out, abbr = set(), [], sorted({names[str(i)]["c"] for i in use})
    for i in use:
        n, ((ra, dec), p) = names[str(i)], stars[i]
        name = RENAME.get(n["name"], n["name"] if n["name"] in NAMES else "")
        if name in seen:
            name = ""
        seen.add(name)
        d, fact = ABOUT.get(name, (None, None))
        hd = re.search(r"\d+", n.get("hd") or "")
        what = (hd and kind_of.get(int(hd[0]))) or "Star"
        if what not in types:
            types.append(what)
        if plx.get(i, 0) >= MIN_PARALLAX and not (name in ABOUT and d is None):
            known = rounded(3261.56 / plx[i])
            if d:
                far.append((name, d, known))
            d = d or known
        row = [round(ra % 360, 2), round(dec, 2), round(p["mag"], 1), round(float(p["bv"] or 0), 1), abbr.index(n["c"]), types.index(what), name or 0, (n["bayer"] or n["flam"] or 0) if not name else 0, d or 0, fact or 0]
        while row[-1] == 0:
            row.pop()
        out.append(row)
    for name, by_hand, known in far:  # what is written by hand must agree with what was measured
        if abs(by_hand / known - 1) > .12:
            print(f"check: {name} is {by_hand} light years by hand, {known} measured")
    print(f"{sum(1 for r in out if len(r) > 8 and r[8])} with a distance, {sum(1 for r in out if types[r[5]] != 'Star')} with a kind; {len(far)} by hand agree or are listed above")
    return types, out, [[abbr.index(c), [[at[i] for i in l if i in at] for l in ls]] for c, ls in lines.items()], [[a, "Boötes" if a == "Boo" else latin.get(a, a).replace("Maior", "Major")] for a in abbr]


def zones():
    deg = lambda s, n: (-1 if s[0] == "-" else 1) * (int(s[1:1 + n]) + int(s[1 + n:3 + n]) / 60)
    z = {}
    for line in open(os.path.join(ZONES, "zone.tab"), encoding="utf-8"):
        if line.startswith("#"):
            continue
        _, c, tz = line.rstrip("\n").split("\t")[:3]
        m = re.match(r"([+-]\d+)([+-]\d+)$", c)
        z[tz] = [round(deg(m[1], 2)), round(deg(m[2], 3))]
    for line in open(os.path.join(ZONES, "tzdata.zi"), encoding="utf-8"):
        w = line.split()
        if w and w[0] == "L" and w[1] in z and "/" in w[2] and w[2] not in z:
            z[w[2]] = z[w[1]]
    return dict(sorted(z.items()))


types, stars, lines, cons = sky()
z = zones()
areas = {}
for name, at in z.items():
    a, rest = name.split("/", 1)
    areas.setdefault(a, []).append(f"{rest}:{at[0]},{at[1]}")
js = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
with open(OUT, "w", encoding="utf-8") as f:
    f.write(f"""// Made by scripts/lights-on-sky.py (E-212); do not edit. Star positions (J2000), magnitudes, colours, letters and the
// constellations' lines come from d3-celestial's data, https://github.com/ofrohn/d3-celestial:
// Copyright (c) 2015, Olaf Frohn. All rights reserved. BSD 3-Clause Licence; its text: docs/lights-on-sky-licence.md in the
// extra-games repository. Kinds of stars from the Yale Bright Star Catalogue's spectral types; distances from parallaxes
// measured by ESA's Hipparcos and Gaia missions (credit: ESA/Hipparcos, ESA/Gaia/DPAC). Time zones: the tz database's zone.tab, public domain.
/** Stars, brightest first: [right ascension, declination, magnitude, colour index, constellation, kind, name, letter, light years, fact]. */
export const STARS = {js(stars)};
/** What a star is, from its spectral type. */
export const KINDS = {js(types)};
/** Constellations: [short name, Latin name]. */
export const CONSTELLATIONS = {js(cons)};
/** Lines: [constellation, [[star, star, …], …]]. */
export const LINES = {js(lines)};
/** Galaxies, clusters and nebulae: [name, right ascension, declination, magnitude, kind, light years, fact]. */
export const DEEP = {js([[x or 0 for x in d] for d in DEEP])};
/** Time zones by area: "City:latitude,longitude" in whole degrees. */
export const ZONES = {js({a: ";".join(v) for a, v in areas.items()})};
""")
print(f"{len(stars)} stars ({sum(1 for s in stars if len(s) > 6 and s[6])} named), {len(lines)} constellations, {len(z)} time zones, {os.path.getsize(OUT) // 1024} KB")
