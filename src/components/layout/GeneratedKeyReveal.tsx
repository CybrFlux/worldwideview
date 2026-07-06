"use client";

/**
 * @file GeneratedKeyReveal.tsx
 * @description One-time reveal panel for a freshly generated personal API key.
 * Shows the security warning, the copyable token, and a dismiss action.
 * Extracted from PersonalApiKeysSection.tsx.
 * @module src/components/layout
 */

import { AlertTriangle } from "lucide-react";
import styles from "./personal-api-keys.module.css";

interface GeneratedKeyRevealProps {
    /** The full plaintext token to reveal exactly once. */
    token: string;
    /** Whether the token has just been copied (drives the button label/color). */
    copied: boolean;
    onCopy: () => void;
    onDismiss: () => void;
}

/**
 * @component GeneratedKeyReveal
 * @description Renders the just-generated key with copy + dismiss controls.
 */
export function GeneratedKeyReveal({
    token, copied, onCopy, onDismiss,
}: GeneratedKeyRevealProps) {
    return (
      <div className={styles.reveal}>
        <div className={styles.revealWarning}>
          <AlertTriangle size={14} className={styles.revealWarningIcon} />
          <span className={styles.revealWarningText}>
            Copy this key now. You won&apos;t be able to see it again. Never commit it to source
            control or share it publicly.
          </span>
        </div>
        <div className={styles.revealRow}>
          <input
            type="text"
            readOnly
            value={token}
            className={`${styles.input} ${styles.tokenInput}`}
            autoComplete="off"
            data-lpignore="true"
            data-form-type="other"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={onCopy}
            className={`${styles.button} ${copied ? styles.copyButtonCopied : styles.copyButton}`}
          >
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className={`${styles.button} ${styles.doneButton}`}
        >
          Done, I&apos;ve saved it
        </button>
      </div>
    );
}
