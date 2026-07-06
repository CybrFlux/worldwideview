#!/usr/bin/env node
/**
 * @file setup.mjs
 * @description One-command local setup utility.
 * Generates a .env file from .env.example and auto-fills sensitive 
 * secrets (like BETTER_AUTH_SECRET) with secure random values.
 * @module scripts
 */

import { existsSync, readFileSync, writeFileSync } from "fs";
import { randomBytes } from "crypto";
import { resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const EXAMPLE = resolve(ROOT, ".env.example");
const TARGET = resolve(ROOT, ".env.local");
const ENV_FILE = resolve(ROOT, ".env");

// Postgres credentials must live in .env — the file docker-compose reads — not
// .env.local. docker-compose.yml requires POSTGRES_USER / POSTGRES_PASSWORD with
// no fallback, so ensure them here (backfilling contributors who already have a
// .env.local, before the short-circuit below). boot-db.mjs also guarantees these
// on `pnpm dev`; this covers the standalone `docker compose up` path.
function ensureEnvFileVar(key, generate) {
    let content = existsSync(ENV_FILE)
        ? readFileSync(ENV_FILE, "utf8")
        : existsSync(EXAMPLE) ? readFileSync(EXAMPLE, "utf8") : "";
    if (new RegExp(`^\\s*${key}\\s*=\\s*\\S`, "m").test(content)) {
        if (!existsSync(ENV_FILE)) writeFileSync(ENV_FILE, content, "utf8");
        return;
    }
    const value = generate();
    const emptyLine = new RegExp(`^\\s*${key}\\s*=.*$`, "m");
    if (emptyLine.test(content)) {
        content = content.replace(emptyLine, `${key}=${value}`);
    } else {
        if (content.length > 0 && !content.endsWith("\n")) content += "\n";
        content += `${key}=${value}\n`;
    }
    writeFileSync(ENV_FILE, content, "utf8");
    console.log(`🔑 Ensured ${key} in .env`);
}
ensureEnvFileVar("POSTGRES_USER", () => "postgres");
ensureEnvFileVar("POSTGRES_PASSWORD", () => randomBytes(24).toString("hex"));

if (existsSync(TARGET)) {
    console.log("✅ .env.local already exists — skipping app-secret setup.");
    console.log("   Delete it and re-run if you want to regenerate.");
    process.exit(0);
}

if (!existsSync(EXAMPLE)) {
    console.error("❌ .env.example not found. Are you in the right directory?");
    process.exit(1);
}

const secret = randomBytes(32).toString("hex");
const encryptionKey = randomBytes(32).toString("hex");
// Random local Postgres password so no two dev machines share the weak
// hardcoded `postgres` credential. docker-compose requires POSTGRES_PASSWORD
// (no fallback), so this must be written before the stack can start.
const postgresUser = "postgres";
const postgresPassword = randomBytes(24).toString("hex");
let content = readFileSync(EXAMPLE, "utf8");

// Fill in the BETTER_AUTH_SECRET line
if (content.includes("BETTER_AUTH_SECRET=")) {
    content = content.replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${secret}`);
} else {
    content += `\nBETTER_AUTH_SECRET=${secret}\n`;
}

// Fill in the ENCRYPTION_MASTER_KEY line
if (content.includes("ENCRYPTION_MASTER_KEY=")) {
    content = content.replace(/^ENCRYPTION_MASTER_KEY=.*$/m, `ENCRYPTION_MASTER_KEY=${encryptionKey}`);
} else {
    content += `\nENCRYPTION_MASTER_KEY=${encryptionKey}\n`;
}

// Fill in the Postgres credentials (required by docker-compose, no fallback).
if (content.includes("POSTGRES_USER=")) {
    content = content.replace(/^POSTGRES_USER=.*$/m, `POSTGRES_USER=${postgresUser}`);
} else {
    content += `\nPOSTGRES_USER=${postgresUser}\n`;
}

if (content.includes("POSTGRES_PASSWORD=")) {
    content = content.replace(/^POSTGRES_PASSWORD=.*$/m, `POSTGRES_PASSWORD=${postgresPassword}`);
} else {
    content += `\nPOSTGRES_PASSWORD=${postgresPassword}\n`;
}

// Keep DATABASE_URL's credentials in sync with the generated Postgres password.
if (content.includes("DATABASE_URL=")) {
    content = content.replace(
        /^DATABASE_URL=postgresql:\/\/[^:]+:[^@]+@/m,
        `DATABASE_URL=postgresql://${postgresUser}:${postgresPassword}@`,
    );
}

// Strip comment-only sections (keep values)
content = content
    .split("\n")
    .map((line) => {
        // Un-comment BETTER_AUTH_SECRET if it was commented out
        if (line.trim().startsWith("# BETTER_AUTH_SECRET=")) return line.replace("# ", "");
        return line;
    })
    .join("\n");

writeFileSync(TARGET, content, "utf8");

console.log("✅ .env.local created with generated BETTER_AUTH_SECRET, ENCRYPTION_MASTER_KEY, and POSTGRES_PASSWORD.");
console.log("   Fill in any optional API keys (Cesium, Bing, OpenSky, etc.)");
console.log("   then run: pnpm dev");
