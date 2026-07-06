"use client";

/**
 * @file ApiKeyRow.tsx
 * @description A single personal API key row with created/last-used metadata and
 * an inline-confirm revoke control. Extracted from PersonalApiKeysSection.tsx.
 * @module src/components/layout
 */

import { Trash2 } from "lucide-react";
import styles from "./personal-api-keys.module.css";

/** A personal API key record as returned by the /api/api-keys routes. */
export interface KeyRecord {
    id: string;
    name: string;
    prefix: string;
    createdAt: string;
    lastUsedAt: string | null;
}

/** Format an ISO timestamp as a locale date, or `unknown` if unparseable. */
export function formatDate(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "unknown" : d.toLocaleDateString();
}

/** Format an ISO timestamp as a coarse "last used N days ago" label. */
export function formatRelative(iso: string | null): string {
    if (!iso) return "Never used";
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "Never used";
    const days = Math.floor((Date.now() - then) / 86400000);
    if (days <= 0) return "Last used today";
    if (days === 1) return "Last used 1 day ago";
    return `Last used ${days} days ago`;
}

interface ApiKeyRowProps {
    record: KeyRecord;
    confirming: boolean;
    onAskRevoke: () => void;
    onCancelRevoke: () => void;
    onConfirmRevoke: () => void;
    isLast: boolean;
}

/**
 * @component ApiKeyRow
 * @description Presents one key and its revoke affordance (with inline confirm).
 */
export function ApiKeyRow({
    record, confirming, onAskRevoke, onCancelRevoke, onConfirmRevoke, isLast,
}: ApiKeyRowProps) {
    return (
      <div className={`${styles.row} ${isLast ? styles.rowLast : ""}`}>
        <div style={{ minWidth: 0 }}>
          <div className={styles.rowName}>{record.name}</div>
          <div className={styles.rowMeta}>
            {`Created ${formatDate(record.createdAt)}`}
            {" · "}
            {formatRelative(record.lastUsedAt)}
          </div>
        </div>
        {confirming ? (
          <div className={styles.rowActions}>
            <button
              type="button"
              onClick={onConfirmRevoke}
              className={`${styles.iconBtn} ${styles.revokeConfirm}`}
            >
              <Trash2 size={14} />
              Revoke?
            </button>
            <button
              type="button"
              onClick={onCancelRevoke}
              className={`${styles.iconBtn} ${styles.revokeCancel}`}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onAskRevoke}
            aria-label="Revoke key"
            title="Revoke key"
            className={`${styles.iconBtn} ${styles.revokeAsk}`}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    );
}
