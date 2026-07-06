/**
 * @file schema.ts
 * @description Zod schema and inferred type for the WWVDocument v1 format — a
 * portable, serializable snapshot of the globe's viewing state: camera transform,
 * timeline context, enabled layers (with their filters), and an optional bounded
 * region of interest.
 *
 * A WWVDocument is the foundation for view-link sharing and keyframed animation:
 * it captures *where the user is looking and what they are looking at*, without
 * embedding any live entity data (recipients re-fetch within `snapshotBounds`).
 *
 * Analogy: it is the "bookmark" of the globe. A bookmark records the page you are
 * on, not the whole book — likewise this records camera + time + which layers are
 * on, not the thousands of live entities those layers render.
 *
 * Reuse: bounds and vocabulary come from existing single-sources-of-truth —
 *  - {@link TIME_WINDOW_VALUES} for the timeline window literal,
 *  - {@link PLUGIN_ID_RE}/{@link PLUGIN_ID_MAX} for layer/plugin identifiers,
 *  - the SDK `FilterValue` discriminated union, mirrored here as a Zod schema.
 */

import { z } from "zod";
import { PLUGIN_ID_MAX, PLUGIN_ID_RE } from "@/lib/mcp/identifierSchemas";
import { TIME_WINDOW_VALUES } from "@/core/globe/types/GlobeCommand";
import { WWV_DOC_VERSION } from "./version";

// ─── Primitive field schemas ─────────────────────────────────

/** Latitude in degrees, WGS84 range. */
const latSchema = z.number().finite().min(-90).max(90);
/** Longitude in degrees, WGS84 range. */
const lonSchema = z.number().finite().min(-180).max(180);
/** Altitude in meters above the ellipsoid. Non-negative and finite. */
const altSchema = z.number().finite().min(0);
/** Free rotation angle in degrees (heading/pitch/roll). */
const angleSchema = z.number().finite().min(-360).max(360);

/** Plugin/layer identifier — same bounds as MCP identifier schemas (SEC-04). */
const layerIdSchema = z
    .string()
    .min(1)
    .max(PLUGIN_ID_MAX)
    .regex(PLUGIN_ID_RE, "must contain only letters, digits, underscores, dots, or hyphens");

/**
 * FilterValue mirror of the SDK discriminated union
 * (`@worldwideview/wwv-plugin-sdk` → FilterValue). Kept in lockstep with the SDK
 * type; the same four variants the runtime `isValidFilterValue` in GlobeCommand.ts
 * accepts. Defined here as Zod so a document can be validated at rest.
 */
export const filterValueSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("text"), value: z.string() }),
    z.object({ type: z.literal("select"), values: z.array(z.string()) }),
    z.object({ type: z.literal("range"), min: z.number().finite(), max: z.number().finite() }),
    z.object({ type: z.literal("boolean"), value: z.boolean() }),
]);

// ─── Composite field schemas ─────────────────────────────────

/** Camera transform: position + orientation, mirrors the globe slice fields. */
export const cameraSchema = z.object({
    lat: latSchema,
    lon: lonSchema,
    alt: altSchema,
    heading: angleSchema,
    pitch: angleSchema,
    roll: angleSchema,
});

/**
 * Timeline context. `currentTime` is an ISO 8601 string (portable across
 * timezones); `timeWindow` is constrained to the shared TIME_WINDOW_VALUES set.
 */
export const timeSchema = z.object({
    currentTime: z
        .string()
        .refine((s) => !Number.isNaN(Date.parse(s)), { message: "must be an ISO 8601 date string" }),
    timeWindow: z.enum(TIME_WINDOW_VALUES),
    isPlaybackMode: z.boolean(),
    playbackSpeed: z.number().finite().positive(),
});

/** A single layer reference: which plugin, whether enabled, and its active filters. */
export const layerRefSchema = z.object({
    pluginId: layerIdSchema,
    enabled: z.boolean(),
    /** Map of filterId → FilterValue. Omitted/empty when the layer has no filters. */
    filters: z.record(z.string(), filterValueSchema).optional(),
});

/**
 * Maximum snapshot radius in kilometers. 20 000 km is roughly half Earth's
 * circumference — a hemisphere — which is the practical ceiling for a "region of
 * interest" and a guard against a recipient being asked to re-fetch the globe.
 */
export const SNAPSHOT_RADIUS_KM_MAX = 20_000;

/** Optional bounded region of interest the recipient should re-fetch live data within. */
export const snapshotBoundsSchema = z.object({
    center: z.object({ lat: latSchema, lon: lonSchema }),
    radiusKm: z.number().finite().positive().max(SNAPSHOT_RADIUS_KM_MAX),
});

/** Optional, non-authoritative metadata carried alongside a document. */
export const documentMetaSchema = z.object({
    title: z.string().max(200).optional(),
    createdAt: z
        .string()
        .refine((s) => !Number.isNaN(Date.parse(s)), { message: "must be an ISO 8601 date string" })
        .optional(),
    /** Free-form app/edition tag for diagnostics; never trusted for logic. */
    source: z.string().max(100).optional(),
});

// ─── Root document schema ────────────────────────────────────

/**
 * The WWVDocument v1 schema. `v` is a literal version discriminant so future
 * versions can be told apart before parsing (see {@link migrateDocument}).
 * `.strict()` rejects unknown top-level keys, keeping the format tight and making
 * malformed/forged documents fail fast.
 */
export const WWVDocumentSchema = z
    .object({
        v: z.literal(WWV_DOC_VERSION),
        camera: cameraSchema,
        time: timeSchema,
        layers: z.array(layerRefSchema),
        snapshotBounds: snapshotBoundsSchema.optional(),
        meta: documentMetaSchema.optional(),
    })
    .strict();

/** The inferred, validated WWVDocument type. Consumers import this, not a hand-written interface. */
export type WWVDocument = z.infer<typeof WWVDocumentSchema>;
export type WWVCamera = z.infer<typeof cameraSchema>;
export type WWVTime = z.infer<typeof timeSchema>;
export type WWVLayerRef = z.infer<typeof layerRefSchema>;
export type WWVSnapshotBounds = z.infer<typeof snapshotBoundsSchema>;
export type WWVDocumentMeta = z.infer<typeof documentMetaSchema>;

/**
 * Convenience validator: parse an unknown value as a WWVDocument, returning a
 * discriminated `success` result (never throws). Prefer this over calling
 * `WWVDocumentSchema.safeParse` directly so call sites read intent-first.
 *
 * @param raw - Untrusted value (e.g. decoded from a URL fragment).
 */
export function parseWWVDocument(
    raw: unknown
): { success: true; data: WWVDocument } | { success: false; error: z.ZodError } {
    const result = WWVDocumentSchema.safeParse(raw);
    if (result.success) {
        return { success: true, data: result.data };
    }
    return { success: false, error: result.error };
}
