#!/usr/bin/env python3
"""Lights On's night sky (E-212): writes games/lights-on/assets/sky-data.js, the only sky data the game has (it asks no
service). Run with a folder holding these files of d3-celestial (https://github.com/ofrohn/d3-celestial, BSD 3-Clause,
Copyright (c) 2015 Olaf Frohn; the notice is in docs/lights-on-sky-licence.md and in the data file):
  data/stars.6.json, data/starnames.json, data/constellations.lines.json, data/constellations.json
and with the time zone database's zone.tab and tzdata.zi (public domain), by default from /usr/share/zoneinfo.

  python3 scripts/lights-on-sky.py <dir with d3-celestial's files> [zoneinfo dir]

Taken: positions (J2000), magnitudes, colours and Bayer letters; the lines and Latin names of the constellations below.
Proper names are only those the IAU lists (NAMES). Distances and facts are few, written by hand and rounded.
"""
import json, math, os, re, sys

SRC, ZONES = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "/usr/share/zoneinfo"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "games", "lights-on", "assets", "sky-data.js")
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
    "Arcturus": (37, "An orange giant, the brightest star of the northern half of the sky."),
    "Rigil Kentaurus": (4.4, "Alpha Centauri: the nearest stars to the Sun."),
    "Vega": (25, "In about 12,000 years it will be the north star."),
    "Capella": (43, "It looks like one star, but two giants circle each other."),
    "Rigel": (860, "A blue supergiant, one of Orion's feet."),
    "Procyon": (11.5, "The name means “before the dog”: it rises before Sirius."),
    "Achernar": (140, "It spins so fast that it is clearly flattened."),
    "Betelgeuse": (None, "A red supergiant. One day it will explode as a supernova."),
    "Hadar": (390, None),
    "Altair": (17, "It turns once in about nine hours; the Sun takes weeks."),
    "Acrux": (320, "The foot of the Southern Cross."),
    "Aldebaran": (65, "An orange giant, the eye of the Bull."),
    "Spica": (250, "Two hot stars, very close together."),
    "Antares": (550, "A red supergiant. The name means “rival of Mars”."),
    "Pollux": (34, "An orange giant, one of the Twins."),
    "Fomalhaut": (25, "A ring of dust surrounds it."),
    "Deneb": (None, "Very far away, and one of the most luminous stars we can see."),
    "Mimosa": (280, None),
    "Regulus": (79, "The heart of the Lion."),
    "Castor": (51, "Six stars that look like one."),
    "Gacrux": (89, "The top of the Southern Cross, a red giant."),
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


def sky():
    names = load("starnames.json")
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
    seen, out, abbr = set(), [], sorted({names[str(i)]["c"] for i in use})
    for i in use:
        n, ((ra, dec), p) = names[str(i)], stars[i]
        name = RENAME.get(n["name"], n["name"] if n["name"] in NAMES else "")
        if name in seen:
            name = ""
        seen.add(name)
        d, fact = ABOUT.get(name, (None, None))
        row = [round(ra % 360, 2), round(dec, 2), round(p["mag"], 1), round(float(p["bv"] or 0), 1), abbr.index(n["c"]), name or 0, (n["bayer"] or n["flam"] or 0) if not name else 0, d or 0, fact or 0]
        while row[-1] == 0:
            row.pop()
        out.append(row)
    return out, [[abbr.index(c), [[at[i] for i in l if i in at] for l in ls]] for c, ls in lines.items()], [[a, "Boötes" if a == "Boo" else latin.get(a, a).replace("Maior", "Major")] for a in abbr]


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


stars, lines, cons = sky()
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
// extra-games repository. Time zones: the tz database's zone.tab, public domain.
/** Stars, brightest first: [right ascension, declination, magnitude, colour index, constellation, name, letter, light years, fact]. */
export const STARS = {js(stars)};
/** Constellations: [short name, Latin name]. */
export const CONSTELLATIONS = {js(cons)};
/** Lines: [constellation, [[star, star, …], …]]. */
export const LINES = {js(lines)};
/** Galaxies, clusters and nebulae: [name, right ascension, declination, magnitude, kind, light years, fact]. */
export const DEEP = {js([[x or 0 for x in d] for d in DEEP])};
/** Time zones by area: "City:latitude,longitude" in whole degrees. */
export const ZONES = {js({a: ";".join(v) for a, v in areas.items()})};
""")
print(f"{len(stars)} stars ({sum(1 for s in stars if len(s) > 5 and s[5])} named), {len(lines)} constellations, {len(z)} time zones, {os.path.getsize(OUT) // 1024} KB")
