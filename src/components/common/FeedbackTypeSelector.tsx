"use client";

/**
 * @file FeedbackTypeSelector.tsx
 * @description Radio group for choosing the feedback category. Extracted from
 * FeedbackDialog.tsx.
 * @module src/components/common
 */

import styles from "./FeedbackDialog.module.css";

/** Selectable feedback categories, in display order. */
const FEEDBACK_TYPES = ["Bug Report", "Feature Request", "Auth and Billing", "General Feedback"];

interface FeedbackTypeSelectorProps {
    value: string;
    onChange: (value: string) => void;
}

/**
 * @component FeedbackTypeSelector
 * @description Renders the labelled radio group of feedback types.
 */
export function FeedbackTypeSelector({ value, onChange }: FeedbackTypeSelectorProps) {
    return (
      <div className={styles.section}>
        <div className={styles.label}>Feedback Type</div>
        <div className={styles.radioGroup}>
          {FEEDBACK_TYPES.map((opt) => (
            <label key={opt} className={styles.radioOption}>
              <input
                type="radio"
                name="feedbackType"
                value={opt}
                checked={value === opt}
                onChange={(e) => onChange(e.target.value)}
                className={styles.radioInput}
              />
              <span className={styles.radioLabel}>{opt}</span>
            </label>
          ))}
        </div>
      </div>
    );
}
