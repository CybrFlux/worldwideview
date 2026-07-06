/**
 * @file serialize.ts
 * @description Pure capture/apply bridge between the live Zustand store and a
 * {@link WWVDocument}. `captureDocument()` reads the current globe/timeline/layers
 * /filters state into a portable document; `applyDocument()` replays that document
 * back onto the store via existing setters and DataBus events.
 *
 * Analogy: `captureDocument` is "take a photo of the dashboard"; `applyDocument`
 * is "set every dial back to match the photo". Neither touches the render loop
 * directly — camera moves go through the same `cameraGoTo` DataBus event the globe
 * command bridge already uses, so there is zero new rendering surface.
 *
 * Both functions accept an injected store/emitter for testability and default to
 * the app singletons, so production call sites stay parameterless.
 */

import { useStore } from "@/core/state/store";
import { dataBus } from "@/core/data/DataBus";
import { setLayerActive } from "@/core/plugins/layerActivation";
import { WWV_DOC_VERSION } from "./version";
import type { WWVDocument, WWVLayerRef } from "./schema";

/** A layer's filter map, keyed by filterId. Matches the filter slice value shape. */
type LayerFilters = NonNullable<WWVLayerRef["filters"]>;
/** A single filter value. */
type LayerFilterValue = LayerFilters[string];

/** Minimal read surface `captureDocument` needs from the store. */
export interface CaptureStoreState {
    cameraLat: number;
    cameraLon: number;
    cameraAlt: number;
    cameraHeading: number;
    cameraPitch: number;
    cameraRoll: number;
    currentTime: Date;
    timeWindow: WWVDocument["time"]["timeWindow"];
    isPlaybackMode: boolean;
    playbackSpeed: number;
    layers: Record<string, { enabled: boolean }>;
    filters: Record<string, LayerFilters>;
}

/** Minimal write surface `applyDocument` needs from the store. */
export interface ApplyStoreState {
    setTimeWindow: (window: WWVDocument["time"]["timeWindow"]) => void;
    setCurrentTime: (time: Date) => void;
    setPlaybackMode: (mode: boolean) => void;
    setPlaybackSpeed: (speed: number) => void;
    setFilter: (pluginId: string, filterId: string, value: LayerFilterValue) => void;
    clearFilters: (pluginId: string) => void;
    layers: Record<string, { enabled: boolean }>;
}

/** Injectable dependencies for `applyDocument` (defaults wire to app singletons). */
export interface ApplyDocumentDeps {
    getState: () => ApplyStoreState;
    emitCameraGoTo: (payload: { lat: number; lon: number; alt: number; heading?: number }) => void;
    setLayerActive: (pluginId: string, enabled: boolean) => void;
}

/** Injectable dependencies for `captureDocument`. */
export interface CaptureDocumentDeps {
    getState: () => CaptureStoreState;
}

const defaultCaptureDeps: CaptureDocumentDeps = {
    getState: () => useStore.getState() as unknown as CaptureStoreState,
};

const defaultApplyDeps: ApplyDocumentDeps = {
    getState: () => useStore.getState() as unknown as ApplyStoreState,
    emitCameraGoTo: (payload) => dataBus.emit("cameraGoTo", payload),
    setLayerActive,
};

/**
 * Reads the current store state into a portable, validation-ready WWVDocument.
 * Only *enabled* layers carry their filters; every known layer is recorded with
 * its enabled flag so `applyDocument` can both enable and disable to match.
 *
 * @param deps - Optional injected store reader (defaults to the app store).
 * @returns A WWVDocument v1 (unvalidated shape — validate with the schema if the
 *   source is untrusted; here the source is our own store so it is well-formed).
 */
export function captureDocument(deps: CaptureDocumentDeps = defaultCaptureDeps): WWVDocument {
    const s = deps.getState();

    const layers: WWVLayerRef[] = Object.entries(s.layers).map(([pluginId, layer]) => {
        const filters = s.filters[pluginId];
        const hasFilters = filters !== undefined && Object.keys(filters).length > 0;
        return {
            pluginId,
            enabled: layer.enabled,
            ...(hasFilters ? { filters } : {}),
        } as WWVLayerRef;
    });

    return {
        v: WWV_DOC_VERSION,
        camera: {
            lat: s.cameraLat,
            lon: s.cameraLon,
            alt: s.cameraAlt,
            heading: s.cameraHeading,
            pitch: s.cameraPitch,
            roll: s.cameraRoll,
        },
        time: {
            currentTime: s.currentTime.toISOString(),
            timeWindow: s.timeWindow,
            isPlaybackMode: s.isPlaybackMode,
            playbackSpeed: s.playbackSpeed,
        },
        layers,
    };
}

/**
 * Applies a validated WWVDocument back onto the live store, reusing the exact
 * paths the globe command bridge uses so behaviour is identical:
 *  - camera → `cameraGoTo` DataBus event (never a direct camera write),
 *  - layers → `setLayerActive` (drives plugin enable/disable + entity cleanup),
 *  - timeline → store setters,
 *  - filters → `setFilter` after clearing the layer's existing filters.
 *
 * Order matters: timeline first (so re-enabled layers fetch against the intended
 * window), then layers, then filters (so filter state lands on active layers).
 * The caller is responsible for having validated `doc` via the schema — this
 * function trusts its input shape.
 *
 * @param doc - A WWVDocument to replay.
 * @param deps - Optional injected store/emitter (defaults to app singletons).
 */
export function applyDocument(doc: WWVDocument, deps: ApplyDocumentDeps = defaultApplyDeps): void {
    const state = deps.getState();

    // 1. Timeline — set window/mode/speed/time before layers re-fetch.
    state.setTimeWindow(doc.time.timeWindow);
    state.setPlaybackMode(doc.time.isPlaybackMode);
    state.setPlaybackSpeed(doc.time.playbackSpeed);
    const parsedTime = new Date(doc.time.currentTime);
    if (!Number.isNaN(parsedTime.getTime())) {
        state.setCurrentTime(parsedTime);
    }

    // 2. Layers — enable/disable to match the document. Only touch layers whose
    //    desired state differs from current, to avoid needless plugin churn.
    for (const layer of doc.layers) {
        const current = state.layers[layer.pluginId]?.enabled ?? false;
        if (current !== layer.enabled) {
            deps.setLayerActive(layer.pluginId, layer.enabled);
        }
    }

    // 3. Filters — replace each enabled layer's filters with the document's.
    for (const layer of doc.layers) {
        if (!layer.enabled) {
            continue;
        }
        state.clearFilters(layer.pluginId);
        if (layer.filters) {
            for (const [filterId, value] of Object.entries(layer.filters)) {
                state.setFilter(layer.pluginId, filterId, value);
            }
        }
    }

    // 4. Camera — issued last so it isn't interrupted by layer-load side effects.
    deps.emitCameraGoTo({
        lat: doc.camera.lat,
        lon: doc.camera.lon,
        alt: doc.camera.alt,
        heading: doc.camera.heading,
    });
}
