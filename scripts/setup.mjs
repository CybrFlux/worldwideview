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

if (existsSync(TARGET)) {
    console.log("✅ .env.local already exists — skipping setup.");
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
