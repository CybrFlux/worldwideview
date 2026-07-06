import { describe, it, expect, vi } from "vitest";
import {
    captureDocument,
    applyDocument,
    type CaptureStoreState,
    type ApplyStoreState,
    type ApplyDocumentDeps,
} from "./serialize";
import { WWVDocumentSchema, type WWVDocument } from "./schema";
import { WWV_DOC_VERSION } from "./version";

function makeCaptureState(overrides: Partial<CaptureStoreState> = {}): CaptureStoreState {
    return {
        cameraLat: 48.8,
        cameraLon: 2.35,
        cameraAlt: 500_000,
        cameraHeading: 10,
        cameraPitch: -45,
        cameraRoll: 0,
        currentTime: new Date("2026-07-05T00:00:00.000Z"),
        timeWindow: "24h",
        isPlaybackMode: false,
        playbackSpeed: 1,
        layers: {},
        filters: {},
        ...overrides,
    };
}

describe("captureDocument", () => {
    it("should produce a schema-valid document from store state", () => {
        const doc = captureDocument({ getState: () => makeCaptureState() });
        expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);
        expect(doc.v).toBe(WWV_DOC_VERSION);
    });

    it("should copy the camera transform verbatim", () => {
        const doc = captureDocument({ getState: () => makeCaptureState() });
        expect(doc.camera).toEqual({
            lat: 48.8,
            lon: 2.35,
            alt: 500_000,
            heading: 10,
            pitch: -45,
            roll: 0,
        });
    });

    it("should serialize currentTime as an ISO string", () => {
        const doc = captureDocument({ getState: () => makeCaptureState() });
        expect(doc.time.currentTime).toBe("2026-07-05T00:00:00.000Z");
    });

    it("should record every known layer with its enabled flag", () => {
        const doc = captureDocument({
            getState: () =>
                makeCaptureState({
                    layers: { aviation: { enabled: true }, maritime: { enabled: false } },
                }),
        });
        expect(doc.layers).toHaveLength(2);
        expect(doc.layers.find((l) => l.pluginId === "aviation")?.enabled).toBe(true);
        expect(doc.layers.find((l) => l.pluginId === "maritime")?.enabled).toBe(false);
    });

    it("should attach filters only for layers that have them", () => {
        const doc = captureDocument({
            getState: () =>
                makeCaptureState({
                    layers: { aviation: { enabled: true }, maritime: { enabled: true } },
                    filters: { aviation: { alt: { type: "range", min: 0, max: 10000 } } },
                }),
        });
        const aviation = doc.layers.find((l) => l.pluginId === "aviation");
        const maritime = doc.layers.find((l) => l.pluginId === "maritime");
        expect(aviation?.filters).toEqual({ alt: { type: "range", min: 0, max: 10000 } });
        expect(maritime?.filters).toBeUndefined();
    });

    it("should not attach an empty filters object", () => {
        const doc = captureDocument({
            getState: () =>
                makeCaptureState({ layers: { aviation: { enabled: true } }, filters: { aviation: {} } }),
        });
        expect(doc.layers[0]?.filters).toBeUndefined();
    });
});

function makeApplyHarness(currentLayers: Record<string, { enabled: boolean }> = {}) {
    const calls = {
        setTimeWindow: vi.fn(),
        setCurrentTime: vi.fn(),
        setPlaybackMode: vi.fn(),
        setPlaybackSpeed: vi.fn(),
        setFilter: vi.fn(),
        clearFilters: vi.fn(),
        setLayerActive: vi.fn(),
        emitCameraGoTo: vi.fn(),
    };
    const state: ApplyStoreState = {
        setTimeWindow: calls.setTimeWindow,
        setCurrentTime: calls.setCurrentTime,
        setPlaybackMode: calls.setPlaybackMode,
        setPlaybackSpeed: calls.setPlaybackSpeed,
        setFilter: calls.setFilter,
        clearFilters: calls.clearFilters,
        layers: currentLayers,
    };
    const deps: ApplyDocumentDeps = {
        getState: () => state,
        emitCameraGoTo: calls.emitCameraGoTo,
        setLayerActive: calls.setLayerActive,
    };
    return { calls, deps };
}

const baseDoc: WWVDocument = {
    v: WWV_DOC_VERSION,
    camera: { lat: 51.5, lon: -0.12, alt: 300_000, heading: 5, pitch: -60, roll: 0 },
    time: { currentTime: "2026-07-05T06:00:00.000Z", timeWindow: "6h", isPlaybackMode: true, playbackSpeed: 4 },
    layers: [
        { pluginId: "aviation", enabled: true, filters: { s: { type: "text", value: "AF" } } },
        { pluginId: "maritime", enabled: false },
    ],
};

describe("applyDocument", () => {
    it("should apply timeline setters from the document", () => {
        const { calls, deps } = makeApplyHarness();
        applyDocument(baseDoc, deps);
        expect(calls.setTimeWindow).toHaveBeenCalledWith("6h");
        expect(calls.setPlaybackMode).toHaveBeenCalledWith(true);
        expect(calls.setPlaybackSpeed).toHaveBeenCalledWith(4);
        expect(calls.setCurrentTime).toHaveBeenCalledWith(new Date("2026-07-05T06:00:00.000Z"));
    });

    it("should emit cameraGoTo with the document camera", () => {
        const { calls, deps } = makeApplyHarness();
        applyDocument(baseDoc, deps);
        expect(calls.emitCameraGoTo).toHaveBeenCalledWith({
            lat: 51.5,
            lon: -0.12,
            alt: 300_000,
            heading: 5,
        });
    });

    it("should only toggle layers whose desired state differs from current", () => {
        // aviation already enabled, maritime already disabled → no setLayerActive calls.
        const { calls, deps } = makeApplyHarness({
            aviation: { enabled: true },
            maritime: { enabled: false },
        });
        applyDocument(baseDoc, deps);
        expect(calls.setLayerActive).not.toHaveBeenCalled();
    });

    it("should enable a currently-disabled layer that the document wants on", () => {
        const { calls, deps } = makeApplyHarness({ aviation: { enabled: false } });
        applyDocument(baseDoc, deps);
        expect(calls.setLayerActive).toHaveBeenCalledWith("aviation", true);
    });

    it("should disable a currently-enabled layer that the document wants off", () => {
        const { calls, deps } = makeApplyHarness({ maritime: { enabled: true } });
        applyDocument(baseDoc, deps);
        expect(calls.setLayerActive).toHaveBeenCalledWith("maritime", false);
    });

    it("should clear then set filters for enabled layers only", () => {
        const { calls, deps } = makeApplyHarness();
        applyDocument(baseDoc, deps);
        expect(calls.clearFilters).toHaveBeenCalledWith("aviation");
        expect(calls.clearFilters).not.toHaveBeenCalledWith("maritime");
        expect(calls.setFilter).toHaveBeenCalledWith("aviation", "s", { type: "text", value: "AF" });
    });

    it("should skip setCurrentTime for an unparseable date without throwing", () => {
        const { calls, deps } = makeApplyHarness();
        const bad = { ...baseDoc, time: { ...baseDoc.time, currentTime: "not-a-date" } };
        expect(() => applyDocument(bad, deps)).not.toThrow();
        expect(calls.setCurrentTime).not.toHaveBeenCalled();
    });
});

describe("round-trip", () => {
    it("capture then apply should reproduce the same observable state", () => {
        const capture = makeCaptureState({
            layers: { aviation: { enabled: true }, maritime: { enabled: false } },
            filters: { aviation: { s: { type: "text", value: "AF" } } },
        });
        const doc = captureDocument({ getState: () => capture });
        expect(WWVDocumentSchema.safeParse(doc).success).toBe(true);

        const { calls, deps } = makeApplyHarness({
            aviation: { enabled: false },
            maritime: { enabled: false },
        });
        applyDocument(doc, deps);
        expect(calls.setLayerActive).toHaveBeenCalledWith("aviation", true);
        expect(calls.setFilter).toHaveBeenCalledWith("aviation", "s", { type: "text", value: "AF" });
        expect(calls.emitCameraGoTo).toHaveBeenCalledWith({
            lat: capture.cameraLat,
            lon: capture.cameraLon,
            alt: capture.cameraAlt,
            heading: capture.cameraHeading,
        });
    });
});
