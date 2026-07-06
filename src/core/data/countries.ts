import countriesData from "./countries.json";

/**
 * A single country's identity and representative centroid coordinates.
 */
export interface CountryData {
    id: string;
    isoCode: string;
    name: string;
    lat: number;
    lon: number;
}

/**
 * Country reference data (ISO code, display name, centroid lat/lon).
 *
 * The underlying records live in `countries.json` — a pure data file — so this
 * module stays a thin, typed loader. The `satisfies` assertion validates the
 * JSON against {@link CountryData} at compile time, so a malformed or missing
 * field in the JSON is a type error rather than a silent runtime bug.
 */
export const COUNTRIES: CountryData[] = countriesData satisfies CountryData[];
