"use client";

/**
 * @file KeysAccessModal.tsx
 * @description Modal that surfaces platform API keys and (outside demo edition)
 * the user's personal API keys. Extracted from Header.tsx.
 * @module src/components/layout/header
 */

import { isDemo } from "@/core/edition";
import { ApiKeysTab } from "../ApiKeysTab";
import { PersonalApiKeysSection } from "../PersonalApiKeysSection";

interface KeysAccessModalProps {
    /** Invoked when the backdrop or Close button is activated. */
    onClose: () => void;
}

/**
 * @component KeysAccessModal
 * @description Full-screen overlay containing the Keys & Access panel.
 */
export function KeysAccessModal({ onClose }: KeysAccessModalProps) {
    return (
      <div
        style={{
                            position: "fixed",
                            inset: 0,
                            background: "rgba(0,0,0,0.45)",
                            display: "flex",
                            alignItems: "flex-start",
                            justifyContent: "center",
                            paddingTop: "5vh",
                            paddingBottom: "5vh",
                            overflowY: "auto",
                            zIndex: 9999,
                        }}
        onClick={onClose}
      >
        <div
          className="glass-panel"
          onClick={(e) => e.stopPropagation()}
          style={{
                                width: "min(700px, 90vw)",
                                maxHeight: "80vh",
                                overflowY: "auto",
                                padding: "24px",
                                borderRadius: "16px",
                                margin: "20px",
                            }}
        >
          <div
            style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    marginBottom: "16px",
                                }}
          >
            <h2 style={{ margin: 0 }}>Keys &amp; Access</h2>

            <button
              type="button"
              className="btn"
              onClick={onClose}
            >
              Close
            </button>
          </div>

          <ApiKeysTab />
          {!isDemo && (
            <>
              <hr style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "var(--space-lg) 0" }} />
              <PersonalApiKeysSection />
            </>
          )}
        </div>
      </div>
    );
}
