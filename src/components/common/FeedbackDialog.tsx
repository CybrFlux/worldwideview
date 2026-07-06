/**
 * @file FeedbackDialog.tsx
 * @description A comprehensive feedback and bug reporting interface.
 * Supports categorization, screenshot capture via getDisplayMedia,
 * file uploads, and automatic diagnostic log attachment. Screenshot/upload
 * state lives in useScreenshotCapture; previews render via AttachmentStrip.
 */

"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { useStore } from "@/core/state/store";
import { getCapturedLogs } from "@/lib/logCatcher";
import { trackEvent } from "@/lib/analytics";
import { useScreenshotCapture } from "./useScreenshotCapture";
import { AttachmentStrip } from "./AttachmentStrip";
import { FeedbackTypeSelector } from "./FeedbackTypeSelector";
import styles from "./FeedbackDialog.module.css";

/**
 * A modal dialog that allows users to submit bug reports, feature requests,
 * and general feedback. The component captures application state, diagnostic
 * logs, and user-provided visuals to facilitate debugging.
 *
 * @returns React component for the feedback portal.
 */
export function FeedbackDialog() {
    const feedbackDialogOpen = useStore((s) => s.feedbackDialogOpen);
    const setFeedbackDialogOpen = useStore((s) => s.setFeedbackDialogOpen);
    const showErrorToast = useStore((s) => s.showErrorToast);

    const [type, setType] = useState("Bug Report");
    const [description, setDescription] = useState("");
    const [steps, setSteps] = useState("");
    const [attachLogs, setAttachLogs] = useState(true);
    const [email, setEmail] = useState(() => {
        if (typeof window !== "undefined") {
            return localStorage.getItem("wwv_feedback_email") || "";
        }
        return "";
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const {
        screenshots, takingScreenshot, fileInputRef,
        handleTakeScreenshot, handleFileUpload, removeScreenshot, resetScreenshots,
    } = useScreenshotCapture();

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newEmail = e.target.value;
        setEmail(newEmail);
        localStorage.setItem("wwv_feedback_email", newEmail);
    };

    if (!feedbackDialogOpen || takingScreenshot) return null;

    const isFormValid = description.length >= 10;

    const handleSubmit = async () => {
        if (!isFormValid) return;

        setIsSubmitting(true);
        try {
            const payload = {
                type,
                description,
                steps,
                attachLogs,
                logData: attachLogs ? getCapturedLogs() : undefined,
                email,
                screenshots,
                timestamp: new Date().toISOString(),
            };

            const webhookUrl = process.env.NEXT_PUBLIC_FEEDBACK_WEBHOOK_URL || "https://n8n.arfquant.com/webhook/feedback";

            const response = await fetch(webhookUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error(`Server returned ${response.status} ${response.statusText}`);
            }

            trackEvent("submit-feedback", { type });

            // Reset state
            setDescription("");
            setSteps("");
            setType("Bug Report");
            resetScreenshots();
            setFeedbackDialogOpen(false);
        } catch (error) {
            console.error("Failed to submit feedback:", error);
            showErrorToast("Failed to submit feedback. Please try again later.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
      <div
        className={styles.overlay}
        onClick={() => setFeedbackDialogOpen(false)}
        onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    setFeedbackDialogOpen(false);
                }
            }}
        role="button"
        tabIndex={0}
        aria-label="Close dialog"
      >
        <div
          className={styles.dialog}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          role="presentation"
        >
          <div className={styles.header}>
            <div className={styles.title}>Provide Feedback</div>
            <button type="button" className={styles.closeButton} onClick={() => setFeedbackDialogOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <div className={styles.content}>
            <FeedbackTypeSelector value={type} onChange={setType} />

            <div className={styles.section}>
              <div className={styles.label}>Description</div>
              <div className={styles.description}>
                Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes:
                <ul className={styles.descriptionList}>
                  <li>Steps to reproduce the issue</li>
                  <li>Expected behavior</li>
                  <li>Actual behavior</li>
                  <li>Any error messages</li>
                  <li>Any relevant information</li>
                </ul>
              </div>
              <div className={styles.textareaContainer}>
                <textarea
                  className={styles.textarea}
                  placeholder="Describe the bug you encountered..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <div className={`${styles.charCount} ${isFormValid ? styles.valid : ""}`}>
                  {description.length}
                  /50
                </div>
              </div>
            </div>

            <div className={styles.section}>
              <div className={styles.label}>Steps to Reproduce</div>
              <div className={styles.textareaContainer}>
                <textarea
                  className={styles.textarea}
                  placeholder="Please list the steps to reproduce the issue"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  style={{ minHeight: "80px" }}
                />
              </div>
            </div>

            <div className={styles.checkboxGroup}>
              <AttachmentStrip
                screenshots={screenshots}
                fileInputRef={fileInputRef}
                onTakeScreenshot={handleTakeScreenshot}
                onUploadClick={() => fileInputRef.current?.click()}
                onFileChange={handleFileUpload}
                onRemove={removeScreenshot}
              />

              <label className={styles.checkboxOption}>
                <input
                  type="checkbox"
                  checked={attachLogs}
                  onChange={(e) => setAttachLogs(e.target.checked)}
                  className={styles.checkboxInput}
                />
                <span className={styles.checkboxLabel}>Attach WorldWideView diagnostic logs and information</span>
              </label>
            </div>

            <div className={styles.section}>
              <div className={styles.label}>Email Address</div>
              <input
                type="email"
                className={styles.input}
                placeholder="name@example.com"
                value={email}
                onChange={handleEmailChange}
              />
            </div>
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={`${styles.submitButton} ${isSubmitting ? styles.submitting : ""} ${isFormValid ? styles.enabled : ""} `}
              onClick={handleSubmit}
              disabled={isSubmitting || !isFormValid}
            >
              {isSubmitting ? "Submitting..." : "Submit"}
            </button>
          </div>
        </div>
      </div>
    );
}
