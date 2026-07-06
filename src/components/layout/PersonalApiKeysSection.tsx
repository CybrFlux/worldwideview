"use client";

/**
 * @file PersonalApiKeysSection.tsx
 * @description The "API & MCP Access" section of the "Keys & Access" modal.
 * Lists the signed-in user's personal bearer keys and supports generate
 * (one-time reveal), inline-confirm revoke, and a max-3 disabled state.
 * Consumes the session-authenticated /api/api-keys routes. Orchestrates the
 * ApiKeyRow / GeneratedKeyReveal components and personal-api-keys.module.css.
 * @module src/components/layout
 */

import { useEffect, useState } from "react";
import {
    KeyRound, Plus, Loader,
} from "lucide-react";
import { sectionHeaderStyle } from "../panels/DataConfig/sharedStyles";
import { ConnectAgentHelper } from "./ConnectAgentHelper";
import { ApiKeyRow, type KeyRecord } from "./ApiKeyRow";
import { GeneratedKeyReveal } from "./GeneratedKeyReveal";
import styles from "./personal-api-keys.module.css";

const MAX_KEYS = 3;
const COPIED_RESET_MS = 1500;

/**
 * @component PersonalApiKeysSection
 * @description Manages the lifecycle of a user's personal API keys.
 */
export function PersonalApiKeysSection() {
    const [keys, setKeys] = useState<KeyRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [name, setName] = useState("");
    const [generating, setGenerating] = useState(false);
    const [generateError, setGenerateError] = useState("");
    const [revealToken, setRevealToken] = useState<string | null>(null);
    const [revokeConfirm, setRevokeConfirm] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        fetch("/api/api-keys")
            .then((r) => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.json();
            })
            .then((data) => setKeys(data.keys ?? []))
            .catch(() => setError("Could not load keys. Try closing and reopening this panel."))
            .finally(() => setLoading(false));
    }, []);

    const atLimit = keys.length >= MAX_KEYS;

    async function handleGenerate() {
        if (generating || atLimit) return;
        setGenerating(true);
        setGenerateError("");
        try {
            const res = await fetch("/api/api-keys", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: name.trim() }),
            });
            if (res.status === 422) {
                setGenerateError("Maximum of 3 keys reached");
                return;
            }
            if (!res.ok) {
                setGenerateError("Failed to generate key. Please try again.");
                return;
            }
            const data = await res.json();
            const created: KeyRecord = {
                id: data.key.id,
                name: data.key.name,
                prefix: data.key.prefix ?? "",
                createdAt: data.key.createdAt,
                lastUsedAt: null,
            };
            setKeys((prev) => [created, ...prev]);
            setRevealToken(data.key.fullToken);
            setName("");
            setCopied(false);
        } catch {
            setGenerateError("Failed to generate key. Please try again.");
        } finally {
            setGenerating(false);
        }
    }

    async function handleRevoke(id: string) {
        const previous = keys;
        setKeys((prev) => prev.filter((k) => k.id !== id));
        setRevokeConfirm(null);
        try {
            const res = await fetch(`/api/api-keys/${id}`, { method: "DELETE" });
            if (!res.ok) setKeys(previous);
        } catch {
            setKeys(previous);
        }
    }

    async function handleCopy() {
        if (!revealToken) return;
        try {
            await navigator.clipboard.writeText(revealToken);
            setCopied(true);
            setTimeout(() => setCopied(false), COPIED_RESET_MS);
        } catch {
            setGenerateError("Could not copy to clipboard. Select and copy manually.");
        }
    }

    return (
      <div className={styles.section}>
        <div style={sectionHeaderStyle}>
          <KeyRound size={10} style={{ marginRight: 4, verticalAlign: "middle" }} />
          API &amp; MCP Access
        </div>
        <div className={styles.subtitleSpaced}>
          Personal bearer keys for authenticating API and MCP requests. Stored server-side.
        </div>

        {loading && (
          <div className={styles.loading}>
            <Loader size={14} className={styles.spinner} />
          </div>
        )}

        {!loading && error && <div className={styles.errorText}>{error}</div>}

        {!loading && !error && keys.length === 0 && (
          <div className={styles.empty}>
            <KeyRound size={24} className={styles.emptyIcon} />
            <div className={styles.emptyTitle}>No API keys yet</div>
            <div className={styles.subtitle}>Generate a key to authenticate API and MCP requests.</div>
          </div>
        )}

        {!loading && !error && keys.length > 0 && (
          <div className={styles.keyList}>
            {keys.map((k, i) => (
              <ApiKeyRow
                key={k.id}
                record={k}
                isLast={i === keys.length - 1}
                confirming={revokeConfirm === k.id}
                onAskRevoke={() => setRevokeConfirm(k.id)}
                onCancelRevoke={() => setRevokeConfirm(null)}
                onConfirmRevoke={() => handleRevoke(k.id)}
              />
            ))}
          </div>
        )}

        {!loading && !error && (
          <>
            <input
              type="text"
              value={name}
              placeholder="Name this key (optional)"
              onChange={(e) => setName(e.target.value)}
              className={`${styles.input} ${styles.nameInput}`}
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={atLimit || generating}
              className={styles.button}
            >
              <Plus size={12} />
              Generate API Key
            </button>
            {atLimit && (
              <div className={styles.limitNote}>
                Maximum of 3 keys reached
              </div>
            )}
            {generateError && (
              <div className={styles.generateError}>{generateError}</div>
            )}
          </>
        )}

        {revealToken && (
          <GeneratedKeyReveal
            token={revealToken}
            copied={copied}
            onCopy={handleCopy}
            onDismiss={() => setRevealToken(null)}
          />
        )}

        <ConnectAgentHelper token={revealToken} />
      </div>
    );
}
