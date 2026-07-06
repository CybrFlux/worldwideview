import { describe, it, expect } from "vitest";
import { WWV_DOC_VERSION, DOCUMENT_MIGRATIONS, migrateDocument } from "./version";

describe("document version", () => {
    it("should expose the current version as 1", () => {
        expect(WWV_DOC_VERSION).toBe(1);
    });

    it("should start with an empty migration registry (v1 is first)", () => {
        expect(DOCUMENT_MIGRATIONS.size).toBe(0);
    });
});

describe("migrateDocument", () => {
    it("should return a current-version document unchanged", () => {
        const doc = { v: 1, camera: {} };
        expect(migrateDocument(doc)).toBe(doc);
    });

    it("should return a document with no applicable migration unchanged", () => {
        // v0 has no registered migration, so nothing is applied.
        const doc = { v: 0 };
        expect(migrateDocument(doc)).toBe(doc);
    });

    it("should pass through non-objects untouched", () => {
        expect(migrateDocument(null)).toBeNull();
        expect(migrateDocument("x")).toBe("x");
        expect(migrateDocument(42)).toBe(42);
        const arr = [1, 2];
        expect(migrateDocument(arr)).toBe(arr);
    });

    it("should not throw on a document with a missing or non-numeric version", () => {
        expect(() => migrateDocument({})).not.toThrow();
        expect(() => migrateDocument({ v: "one" })).not.toThrow();
        expect(migrateDocument({ v: "one" })).toEqual({ v: "one" });
    });
});
