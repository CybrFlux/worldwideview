/**
 * @file encodeViewLink.ts
 * @description Codec that turns a {@link WWVDocument} into a compact, URL-safe
 * string suitable for a `#v=` location fragment, and back. The fragment never
 * reaches the server (browsers do not send `#...` in requests), so a view-link is
 * fully client-side — no route, no API, no storage.
 *
 * Analogy: it is a "zip file in a URL". We JSON-stringify the document, deflate it
 * to shrink it, then re-encode the bytes as base64url so it survives being pasted
 * into a URL. Decoding reverses each step and re-validates with the schema, so a
 * tampered or corrupt link is rejected rather than trusted.
 *
 * Safety:
 *  - `decodeViewLink` NEVER throws — it returns `null` on any failure.
 *  - Decompression is bounded (`MAX_DECOMPRESSED_BYTES`) to defeat "zip bombs".
 *  - The decoded value is run through `WWVDocumentSchema.safeParse`; only a
 *    fully valid v1 document is returned.
 */

import { WWVDocumentSchema, type WWVDocument } from "@/core/document/schema";

/** Envelope scheme prefix. `1` = envelope version; distinguishes future formats. */
const ENVELOPE_VERSION = "1";
/** Payload codec marker: `d` = deflate-compressed, `r` = raw (uncompressed) JSON. */
const CODEC_DEFLATE = "d";
const CODEC_RAW = "r";

/**
 * Hard ceiling on decompressed JSON size (in bytes). A legitimate document with a
 * handful of layers and filters is well under 10 KB; 256 KB is a generous cap that
 * still stops a maliciously crafted highly-compressible payload from expanding
 * without bound. Decoding aborts and returns `null` once this is exceeded.
 */
export const MAX_DECOMPRESSED_BYTES = 256 * 1024;

/** Hard ceiling on the encoded base64url payload length before we even try to decode. */
export const MAX_ENCODED_LENGTH = 64 * 1024;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** True when the environment provides the Compression Streams API. */
function hasCompressionStreams(): boolean {
    return (
        typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined"
    );
}

// ─── base64url helpers (no padding, URL-safe alphabet) ───────

function bytesToBase64Url(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]!);
    }
    const base64 = btoa(binary);
    return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
    // Restore standard base64 alphabet and padding.
    const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

// ─── deflate / inflate via Compression Streams ───────────────

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
    const stream = new Response(
        new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"))
    );
    return new Uint8Array(await stream.arrayBuffer());
}

/**
 * Inflate a deflate stream, aborting if the running output exceeds
 * `MAX_DECOMPRESSED_BYTES`. Reads chunk-by-chunk so a bomb is stopped early
 * rather than after fully materializing.
 */
async function inflateBounded(bytes: Uint8Array): Promise<Uint8Array | null> {
    const ds = new DecompressionStream("deflate");
    const writer = ds.writable.getWriter();
    void writer.write(bytes as BufferSource);
    void writer.close();

    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
                total += value.byteLength;
                if (total > MAX_DECOMPRESSED_BYTES) {
                    void reader.cancel();
                    return null;
                }
                chunks.push(value);
            }
        }
    } catch {
        return null;
    }

    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        out.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return out;
}

// ─── public API ──────────────────────────────────────────────

/**
 * Encodes a WWVDocument into a URL-safe string for a `#v=` fragment.
 * Uses deflate + base64url when the Compression Streams API is available,
 * otherwise falls back to a raw (uncompressed) base64url JSON payload. The result
 * is self-describing via a two-character prefix, so `decodeViewLink` needs no side
 * channel to know how to reverse it.
 *
 * @param doc - The document to encode. (Caller supplies a well-formed document;
 *   round-tripping guarantees decode validation regardless.)
 * @returns The encoded string (without the `#v=` prefix).
 */
export async function encodeViewLink(doc: WWVDocument): Promise<string> {
    const json = JSON.stringify(doc);
    const jsonBytes = textEncoder.encode(json);

    if (hasCompressionStreams()) {
        try {
            const compressed = await deflate(jsonBytes);
            return ENVELOPE_VERSION + CODEC_DEFLATE + bytesToBase64Url(compressed);
        } catch {
            // Fall through to raw encoding on any compression failure.
        }
    }
    return ENVELOPE_VERSION + CODEC_RAW + bytesToBase64Url(jsonBytes);
}

/**
 * Decodes a `#v=` fragment payload back into a validated WWVDocument.
 * Returns `null` for any malformed, oversized, tampered, or schema-invalid input.
 * Never throws.
 *
 * @param encoded - The encoded string (without the `#v=` prefix). A leading
 *   `#v=` or `v=` is tolerated and stripped for convenience.
 */
export async function decodeViewLink(encoded: string): Promise<WWVDocument | null> {
    if (typeof encoded !== "string" || encoded.length === 0) {
        return null;
    }

    // Tolerate callers passing the whole fragment.
    let payload = encoded;
    if (payload.startsWith("#v=")) payload = payload.slice(3);
    else if (payload.startsWith("v=")) payload = payload.slice(2);

    if (payload.length > MAX_ENCODED_LENGTH) {
        return null;
    }

    const envelope = payload.slice(0, 1);
    const codec = payload.slice(1, 2);
    const body = payload.slice(2);
    if (envelope !== ENVELOPE_VERSION || body.length === 0) {
        return null;
    }

    let jsonBytes: Uint8Array | null;
    try {
        const raw = base64UrlToBytes(body);
        if (codec === CODEC_DEFLATE) {
            jsonBytes = await inflateBounded(raw);
        } else if (codec === CODEC_RAW) {
            jsonBytes = raw.byteLength <= MAX_DECOMPRESSED_BYTES ? raw : null;
        } else {
            return null;
        }
    } catch {
        return null;
    }

    if (jsonBytes === null) {
        return null;
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(textDecoder.decode(jsonBytes));
    } catch {
        return null;
    }

    const result = WWVDocumentSchema.safeParse(parsed);
    return result.success ? result.data : null;
}
