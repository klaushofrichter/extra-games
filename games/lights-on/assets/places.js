// Larger cities for the night sky (E-212), by region: the choice "Place for the stars" in the manifest lists the same ids
// (tests/lights-on-sky.test.ts compares them). Latitude and longitude in degrees, north and east positive.
export const PLACES = {
  "london": [51.5, -0.1], "dublin": [53.3, -6.3], "paris": [48.9, 2.4], "madrid": [40.4, -3.7], "lisbon": [38.7, -9.1], "amsterdam": [52.4, 4.9], "berlin": [52.5, 13.4], "zurich": [47.4, 8.5], "vienna": [48.2, 16.4], "rome": [41.9, 12.5], "athens": [38.0, 23.7], "stockholm": [59.3, 18.1], "warsaw": [52.2, 21.0], "istanbul": [41.0, 29.0],
  "new-york": [40.7, -74.0], "toronto": [43.7, -79.4], "chicago": [41.9, -87.6], "houston": [29.8, -95.4], "denver": [39.7, -105.0], "los-angeles": [34.1, -118.2], "vancouver": [49.3, -123.1], "honolulu": [21.3, -157.9], "mexico-city": [19.4, -99.1],
  "bogota": [4.7, -74.1], "lima": [-12.0, -77.0], "santiago": [-33.4, -70.7], "buenos-aires": [-34.6, -58.4], "sao-paulo": [-23.6, -46.6],
  "cairo": [30.0, 31.2], "lagos": [6.5, 3.4], "nairobi": [-1.3, 36.8], "cape-town": [-33.9, 18.4],
  "dubai": [25.2, 55.3], "delhi": [28.6, 77.2], "bangkok": [13.8, 100.5], "singapore": [1.4, 103.8], "hong-kong": [22.3, 114.2], "shanghai": [31.2, 121.5], "seoul": [37.6, 127.0], "tokyo": [35.7, 139.7],
  "perth": [-31.9, 115.9], "sydney": [-33.9, 151.2], "auckland": [-36.8, 174.8],
};
/** Where the sky is seen from when nothing else is known: the old Royal Observatory. */
export const GREENWICH = { lat: 51.5, lon: 0 };
