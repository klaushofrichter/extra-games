# Night sky data: source and licence

The stars' positions, magnitudes, colours and letters and the constellations' lines in `games/lights-on/assets/sky-data.js` are
taken from the data files of [d3-celestial](https://github.com/ofrohn/d3-celestial) by `scripts/lights-on-sky.py`, under this licence:

```
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

d3-celestial names as its own sources, among others, XHIP: An Extended Hipparcos Compilation (Anderson and Francis 2012, VizieR V/137D),
the cross indexes VizieR IV/27A and IV/22, and the IAU's constellation pages for the lines.

Elsewhere in the sky:

- **Time zones to places:** `zone.tab` and `tzdata.zi` of the [tz database](https://www.iana.org/time-zones), public domain, rounded to
  whole degrees.
- **Planets:** computed from JPL's [approximate Keplerian elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) for 1800 to 2050
  (Standish). **The Moon:** the short series of the *Astronomical Almanac*, good to about a third of a degree.
- **Kinds of stars** ("Orange giant"): derived from the spectral types of the Yale Bright Star Catalogue, 5th edition (Hoffleit and Warren
  1991), as JSON from [YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog) (MIT, Copyright (c) 2016 Bretton Wade).
- **Distances of stars:** from parallaxes measured by ESA's Hipparcos and Gaia missions (credit: ESA/Hipparcos, ESA/Gaia/DPAC), read
  from the catalogue file of the npm package [star-catalog-lite](https://www.npmjs.com/package/star-catalog-lite) 1.3.1. Only two numbers of a record are used, the Hipparcos
  number and the parallax; its star names and constellations, partly from Stellarium under CC BY-SA, are not taken. A distance is given only up to 326 light years, where
  it is good to about 10 %.
- **Facts, and the distances** of a few well-known stars, of clusters and of galaxies are written by hand in the script, rounded; where
  both exist, the script compares them.
- **Test values** in `tests/lights-on-sky.test.ts` were computed once with PyEphem.
