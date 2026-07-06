import { describe, it, expect } from "vitest";
import {
    WWVDocumentSchema,
    parseWWVDocument,
    filterValueSchema,
    SNAPSHOT_RADIUS_KM_MAX,
    type WWVDocument,
} from "./schema";
import { WWV_DOC_VERSION } from "./version";

/** A minimal, fully-valid v1 document used as a base for mutation in tests. */
function validDoc(): WWVDocument {
    return {
        v: WWV_DOC_VERSION,
        camera: { lat: 20, lon: 0, alt: 20_000_000, heading: 0, pitch: -90, roll: 0 },
        time: {
            currentTime: "2026-07-05T00:00:00.000Z",
            timeWindow: "24h",
            isPlaybackMode: false,
            playbackSpeed: 1,
        },
        layers: [
            { pluginId: "aviation", enabled: true },
            {
                pluginId: "maritime",
                enabled: false,
                filters: { status: { type: "select", values: ["moored"] } },
            },
        ],
    };
}

describe("WWVDocumentSchema", () => {
    describe("valid documents", () => {
        it("should accept a minimal valid document", () => {
            const result = WWVDocumentSchema.safeParse(validDoc());
            expect(result.success).toBe(true);
        });

        it("should accept a document with snapshotBounds and meta", () => {
            const doc: WWVDocument = {
                ...validDoc(),
                snapshotBounds: { center: { lat: 51.5, lon: -0.12 }, radiusKm: 500 },
                meta: {
                    title: "London approach",
                    createdAt: "2026-07-05T12:00:00.000Z",
                    source: "local",
                },
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
        });

        it("should accept every filter variant", () => {
            const doc: WWVDocument = {
                ...validDoc(),
                layers: [
                    {
                        pluginId: "aviation",
                        enabled: true,
                        filters: {
                            a: { type: "text", value: "AF" },
                            b: { type: "select", values: ["x", "y"] },
                            c: { type: "range", min: 0, max: 100 },
                            d: { type: "boolean", value: true },
                        },
                    },
                ],
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
        });

        it("should accept an empty layers array", () => {
            expect(WWVDocumentSchema.safeParse({ ...validDoc(), layers: [] }).success).toBe(true);
        });

        it("should accept every allowed timeWindow literal", () => {
            for (const w of ["1h", "6h", "24h", "48h", "7d"] as const) {
                const doc = { ...validDoc(), time: { ...validDoc().time, timeWindow: w } };
                expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
            }
        });
    });

    describe("invalid documents", () => {
        it("should reject a wrong version literal", () => {
            expect(WWVDocumentSchema.safeParse({ ...validDoc(), v: 2 }).success).toBe(false);
        });

        it("should reject a missing version", () => {
            const doc = validDoc() as Partial<WWVDocument>;
            delete doc.v;
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should reject unknown top-level keys (strict)", () => {
            expect(
                WWVDocumentSchema.safeParse({ ...validDoc(), extra: "nope" }).success
            ).toBe(false);
        });

        it("should reject a non-object", () => {
            expect(WWVDocumentSchema.safeParse(null).success).toBe(false);
            expect(WWVDocumentSchema.safeParse("string").success).toBe(false);
            expect(WWVDocumentSchema.safeParse([]).success).toBe(false);
        });

        it("should reject an invalid timeWindow", () => {
            const doc = { ...validDoc(), time: { ...validDoc().time, timeWindow: "3h" } };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should reject a non-ISO currentTime", () => {
            const doc = { ...validDoc(), time: { ...validDoc().time, currentTime: "not-a-date" } };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should reject a non-positive playbackSpeed", () => {
            const doc = { ...validDoc(), time: { ...validDoc().time, playbackSpeed: 0 } };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should reject a pluginId with illegal characters", () => {
            const doc = { ...validDoc(), layers: [{ pluginId: "bad id!", enabled: true }] };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should reject an unknown filter type", () => {
            const doc = {
                ...validDoc(),
                layers: [
                    { pluginId: "aviation", enabled: true, filters: { a: { type: "color", value: "#fff" } } },
                ],
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });
    });

    describe("bounds", () => {
        it.each([
            ["lat too high", { camera: { lat: 91, lon: 0, alt: 1000, heading: 0, pitch: 0, roll: 0 } }],
            ["lat too low", { camera: { lat: -91, lon: 0, alt: 1000, heading: 0, pitch: 0, roll: 0 } }],
            ["lon too high", { camera: { lat: 0, lon: 181, alt: 1000, heading: 0, pitch: 0, roll: 0 } }],
            ["lon too low", { camera: { lat: 0, lon: -181, alt: 1000, heading: 0, pitch: 0, roll: 0 } }],
            ["negative alt", { camera: { lat: 0, lon: 0, alt: -1, heading: 0, pitch: 0, roll: 0 } }],
        ])("should reject camera with %s", (_label, patch) => {
            expect(WWVDocumentSchema.safeParse({ ...validDoc(), ...patch }).success).toBe(false);
        });

        it("should accept camera at exact WGS84 extremes", () => {
            const doc = {
                ...validDoc(),
                camera: { lat: 90, lon: 180, alt: 0, heading: 360, pitch: -360, roll: 0 },
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
        });

        it("should reject snapshotBounds radius over the cap", () => {
            const doc = {
                ...validDoc(),
                snapshotBounds: { center: { lat: 0, lon: 0 }, radiusKm: SNAPSHOT_RADIUS_KM_MAX + 1 },
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });

        it("should accept snapshotBounds radius at exactly the cap", () => {
            const doc = {
                ...validDoc(),
                snapshotBounds: { center: { lat: 0, lon: 0 }, radiusKm: SNAPSHOT_RADIUS_KM_MAX },
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
        });

        it("should reject a non-positive snapshotBounds radius", () => {
            const doc = {
                ...validDoc(),
                snapshotBounds: { center: { lat: 0, lon: 0 }, radiusKm: 0 },
            };
            expect(WWVDocumentSchema.safeParse(doc).success).toBe(false);
        });
    });

    describe("parseWWVDocument", () => {
        it("should return success with data for a valid document", () => {
            const result = parseWWVDocument(validDoc());
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.v).toBe(WWV_DOC_VERSION);
            }
        });

        it("should return failure with a ZodError for an invalid document", () => {
            const result = parseWWVDocument({ v: 1 });
            expect(result.success).toBe(false);
            if (!result.success) {
                expect(result.error.issues.length).toBeGreaterThan(0);
            }
        });

        it("should never throw on arbitrary input", () => {
            expect(() => parseWWVDocument(undefined)).not.toThrow();
            expect(() => parseWWVDocument(Symbol("x"))).not.toThrow();
            expect(() => parseWWVDocument(12345)).not.toThrow();
        });
    });
});

describe("filterValueSchema", () => {
    it("should reject a text filter with a non-string value", () => {
        expect(filterValueSchema.safeParse({ type: "text", value: 5 }).success).toBe(false);
    });

    it("should reject a select filter with non-string members", () => {
        expect(filterValueSchema.safeParse({ type: "select", values: [1, 2] }).success).toBe(false);
    });

    it("should reject a range filter missing max", () => {
        expect(filterValueSchema.safeParse({ type: "range", min: 0 }).success).toBe(false);
    });
});
