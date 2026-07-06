import { describe, it, expect } from "vitest";
import {
    encodeViewLink,
    decodeViewLink,
    MAX_ENCODED_LENGTH,
} from "./encodeViewLink";
import { WWV_DOC_VERSION } from "@/core/document/version";
import type { WWVDocument } from "@/core/document/schema";

function validDoc(overrides: Partial<WWVDocument> = {}): WWVDocument {
    return {
        v: WWV_DOC_VERSION,
        camera: { lat: 20, lon: 0, alt: 20_000_000, heading: 0, pitch: -90, roll: 0 },
        time: {
            currentTime: "2026-07-05T00:00:00.000Z",
            timeWindow: "24h",
            isPlaybackMode: false,
            playbackSpeed: 1,
        },
        layers: [{ pluginId: "aviation", enabled: true }],
        ...overrides,
    };
}

describe("encodeViewLink / decodeViewLink round-trip", () => {
    it("should round-trip a minimal document", async () => {
        const doc = validDoc();
        const encoded = await encodeViewLink(doc);
        const decoded = await decodeViewLink(encoded);
        expect(decoded).toEqual(doc);
    });

    it("should round-trip a document with filters, bounds, and meta", async () => {
        const doc = validDoc({
            layers: [
                {
                    pluginId: "maritime",
                    enabled: true,
                    filters: {
                        s: { type: "select", values: ["a", "b", "c"] },
                        r: { type: "range", min: -10, max: 42.5 },
                    },
                },
                { pluginId: "aviation", enabled: false },
            ],
            snapshotBounds: { center: { lat: 51.5, lon: -0.12 }, radiusKm: 750 },
            meta: { title: "Channel", createdAt: "2026-07-05T01:00:00.000Z", source: "local" },
        });
        const decoded = await decodeViewLink(await encodeViewLink(doc));
        expect(decoded).toEqual(doc);
    });

    it("should produce a URL-safe payload (base64url alphabet only)", async () => {
        const encoded = await encodeViewLink(validDoc());
        // Prefix (2 chars) + base64url body: no +, /, or = anywhere.
        expect(encoded).toMatch(/^[0-9A-Za-z][dr][A-Za-z0-9_-]+$/);
        expect(encoded).not.toContain("+");
        expect(encoded).not.toContain("/");
        expect(encoded).not.toContain("=");
    });

    it("should tolerate a leading #v= or v= prefix on decode", async () => {
        const doc = validDoc();
        const encoded = await encodeViewLink(doc);
        expect(await decodeViewLink(`#v=${encoded}`)).toEqual(doc);
        expect(await decodeViewLink(`v=${encoded}`)).toEqual(doc);
    });
});

describe("decodeViewLink failure handling (never throws, returns null)", () => {
    it("should return null for an empty or non-string input", async () => {
        expect(await decodeViewLink("")).toBeNull();
        // @ts-expect-error — exercising runtime guard with a wrong type
        expect(await decodeViewLink(null)).toBeNull();
        // @ts-expect-error — exercising runtime guard with a wrong type
        expect(await decodeViewLink(undefined)).toBeNull();
    });

    it("should return null for garbage / non-base64url bodies", async () => {
        expect(await decodeViewLink("1d!!!not base64!!!")).toBeNull();
        expect(await decodeViewLink("1r@@@@")).toBeNull();
    });

    it("should return null for an unknown envelope version", async () => {
        const encoded = await encodeViewLink(validDoc());
        const tampered = "9" + encoded.slice(1);
        expect(await decodeViewLink(tampered)).toBeNull();
    });

    it("should return null for an unknown codec marker", async () => {
        const encoded = await encodeViewLink(validDoc());
        const tampered = encoded.slice(0, 1) + "x" + encoded.slice(2);
        expect(await decodeViewLink(tampered)).toBeNull();
    });

    it("should return null when the payload exceeds MAX_ENCODED_LENGTH", async () => {
        const huge = "1r" + "A".repeat(MAX_ENCODED_LENGTH + 1);
        expect(await decodeViewLink(huge)).toBeNull();
    });

    it("should return null for a valid-shaped but schema-invalid payload", async () => {
        // Manually craft a raw envelope carrying a document with a bad version.
        const badJson = JSON.stringify({ ...validDoc(), v: 999 });
        const bytes = new TextEncoder().encode(badJson);
        let binary = "";
        for (const b of bytes) binary += String.fromCharCode(b);
        const b64url = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        expect(await decodeViewLink("1r" + b64url)).toBeNull();
    });

    it("should return null when a flipped byte corrupts the compressed stream", async () => {
        const encoded = await encodeViewLink(validDoc());
        // Corrupt a character deep in the body; decode must not throw.
        const mid = Math.floor(encoded.length / 2);
        const swap = encoded[mid] === "A" ? "B" : "A";
        const corrupted = encoded.slice(0, mid) + swap + encoded.slice(mid + 1);
        const result = await decodeViewLink(corrupted);
        // Either it fails to inflate/parse (null) or — very rarely — decodes to a
        // still-valid document; both are acceptable, but it must never throw.
        expect(result === null || result.v === WWV_DOC_VERSION).toBe(true);
    });
});

describe("decodeViewLink fuzz", () => {
    it("should never throw on random ascii strings", async () => {
        const alphabet = "abcABC012-_!@#=+/ \t";
        for (let i = 0; i < 200; i += 1) {
            const len = Math.floor(Math.random() * 40);
            let s = "";
            for (let j = 0; j < len; j += 1) {
                s += alphabet[Math.floor(Math.random() * alphabet.length)];
            }
            // Must resolve (to null or a doc), never reject.
            await expect(decodeViewLink(s)).resolves.not.toThrow;
            const r = await decodeViewLink(s);
            expect(r === null || r.v === WWV_DOC_VERSION).toBe(true);
        }
    });
});
