/**
 * Thin structured logger shared by client and server code.
 *
 * `debug()` and `info()` are gated to non-production output (or whenever
 * `NEXT_PUBLIC_WWV_DEBUG === "true"`), so operational chatter — and any
 * incidental PII in debug payloads — stays out of production logs. `warn()`
 * and `error()` always emit.
 *
 * Every method delegates to the matching `console.*` call, so the client-side
 * {@link module:logCatcher} interceptor and the server-side Sentry console
 * integration continue to capture output exactly as before.
 *
 * Prefer this over raw `console.log` (which lint now forbids): use `debug` for
 * development tracing, `info` for gated informational output, and `warn`/`error`
 * for conditions that must always surface.
 *
 * @module logger
 */

/**
 * Whether gated log levels (`debug`, `info`) should emit.
 *
 * True in any non-production environment, or when the `NEXT_PUBLIC_WWV_DEBUG`
 * flag is explicitly set to `"true"` (useful for diagnosing a production issue
 * without a rebuild, since it is a public env var readable in the browser).
 */
function isDebugEnabled(): boolean {
    if (process.env.NEXT_PUBLIC_WWV_DEBUG === "true") return true;
    return process.env.NODE_ENV !== "production";
}

export const logger = {
    /** Development tracing. Suppressed in production unless `NEXT_PUBLIC_WWV_DEBUG` is set. */
    debug(...args: unknown[]): void {
        if (isDebugEnabled()) console.debug(...args);
    },
    /** Gated informational output. Suppressed in production unless `NEXT_PUBLIC_WWV_DEBUG` is set. */
    info(...args: unknown[]): void {
        if (isDebugEnabled()) console.info(...args);
    },
    /** Always emitted. Use for recoverable problems that should surface in any environment. */
    warn(...args: unknown[]): void {
        console.warn(...args);
    },
    /** Always emitted. Use for errors and failed operations. */
    error(...args: unknown[]): void {
        console.error(...args);
    },
} as const;
