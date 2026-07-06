/**
 * @file version.ts
 * @description Version constant and forward-compatibility migration registry for
 * the WWVDocument format. A WWVDocument is a portable, serializable snapshot of
 * the globe's camera, timeline, and layer state (see {@link ./schema.ts}).
 *
 * Analogy: think of a WWVDocument like a saved game file. `WWV_DOC_VERSION` is the
 * game's save-format version. When the format changes in a future release, an old
 * save must be "upgraded" step by step until it matches the current format — that
 * step-by-step upgrade path is what the migration registry holds.
 */

/**
 * The current WWVDocument schema version.
 *
 * Bump this whenever the document shape changes in a backward-incompatible way,
 * and register a migration from the previous version in {@link DOCUMENT_MIGRATIONS}.
 */
export const WWV_DOC_VERSION = 1 as const;

/**
 * A single migration step. Takes an unknown document that has already been parsed
 * as JSON and is known to be at version `from`, and returns a document shaped for
 * version `from + 1`. Migrations MUST be pure and MUST NOT throw — return the input
 * untouched (or a best-effort upgrade) and let the final {@link schema} `safeParse`
 * reject anything that cannot be salvaged.
 */
export interface DocumentMigration {
    /** The source version this migration upgrades FROM. */
    readonly from: number;
    /** Upgrades a raw document object from `from` to `from + 1`. */
    readonly migrate: (raw: unknown) => unknown;
}

/**
 * Ordered registry of forward-compatibility migrations, keyed by source version.
 *
 * Empty today because v1 is the first version — there is nothing to migrate from.
 * When `WWV_DOC_VERSION` becomes 2, add `{ from: 1, migrate: (raw) => ... }` here.
 * The registry is intentionally a plain map so callers can look up a migration by
 * source version in O(1) and walk the chain deterministically.
 */
export const DOCUMENT_MIGRATIONS: ReadonlyMap<number, DocumentMigration> = new Map<
    number,
    DocumentMigration
>();

/**
 * Walks the migration chain to bring a raw, JSON-parsed document up to the current
 * `WWV_DOC_VERSION`. Returns the raw input unchanged when no migration applies
 * (the common case today, since the registry is empty and v1 is current).
 *
 * This never throws: an unrecognized or malformed `v` field simply produces no
 * applicable migration, and the caller's `safeParse` is the single point that
 * accepts or rejects the result.
 *
 * @param raw - A value already parsed from JSON (untrusted shape).
 * @returns The document advanced as far along the migration chain as possible.
 */
export function migrateDocument(raw: unknown): unknown {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        return raw;
    }

    let current: unknown = raw;
    // Guard against cycles / malformed chains with a hard step cap.
    for (let step = 0; step < WWV_DOC_VERSION; step += 1) {
        const version = (current as { v?: unknown }).v;
        if (typeof version !== "number" || version >= WWV_DOC_VERSION) {
            break;
        }
        const migration = DOCUMENT_MIGRATIONS.get(version);
        if (!migration) {
            break;
        }
        current = migration.migrate(current);
    }

    return current;
}
