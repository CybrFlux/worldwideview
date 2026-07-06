"use client";

/**
 * @file useScreenshotCapture.ts
 * @description Screenshot + image-attachment state for the feedback dialog:
 * capture via getDisplayMedia, file upload to data URLs, and removal. Extracted
 * from FeedbackDialog.tsx.
 * @module src/components/common
 */

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";

/** Delay after the share picker closes before grabbing the frame (ms). */
const CAPTURE_SETTLE_MS = 800;
/** Delay to let React paint the hidden-dialog state before capture (ms). */
const RENDER_SETTLE_MS = 50;

export interface UseScreenshotCaptureResult {
    /** Data-URL screenshots collected so far. */
    screenshots: string[];
    /** True while a screen capture is in progress (dialog is hidden). */
    takingScreenshot: boolean;
    /** Ref for the hidden file input used by "Upload image". */
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    /** Capture the current tab/screen via getDisplayMedia. */
    handleTakeScreenshot: () => Promise<void>;
    /** Read selected image files into data URLs and append them. */
    handleFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
    /** Remove a screenshot by index. */
    removeScreenshot: (index: number) => void;
    /** Clear all collected screenshots. */
    resetScreenshots: () => void;
}

/**
 * @hook useScreenshotCapture
 * @description Owns the imperative capture/upload logic so FeedbackDialog stays
 * declarative.
 */
export function useScreenshotCapture(): UseScreenshotCaptureResult {
    const [screenshots, setScreenshots] = useState<string[]>([]);
    const [takingScreenshot, setTakingScreenshot] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const readers = files.map((file) => new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                resolve((event.target?.result as string) || "");
            };
            reader.readAsDataURL(file);
        }));

        Promise.all(readers).then((dataUrls) => {
            setScreenshots((prev) => [...prev, ...dataUrls.filter(Boolean)]);
        });

        // Reset input
        e.target.value = "";
    };

    const handleTakeScreenshot = async () => {
        setTakingScreenshot(true);

        // Wait for React to render the hidden dialog state
        await new Promise((r) => { setTimeout(r, RENDER_SETTLE_MS); });

        try {
            // @ts-expect-error - preferCurrentTab is a recent addition
            const stream = await navigator.mediaDevices.getDisplayMedia({ video: { preferCurrentTab: true } });
            const video = document.createElement("video");
            video.srcObject = stream;
            video.play();

            await new Promise((resolve) => {
                video.onloadedmetadata = resolve;
            });

            // Wait to allow the browser's native "Choose what to share" dialog
            // to completely finish its fade-out animation before we capture the frame.
            await new Promise((r) => { setTimeout(r, CAPTURE_SETTLE_MS); });

            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                setScreenshots((prev) => [...prev, canvas.toDataURL("image/jpeg", 0.9)]);
            }

            stream.getTracks().forEach((t) => t.stop());
        } catch (err) {
            console.error("Screen capture failed or was cancelled:", err);
        } finally {
            setTakingScreenshot(false);
        }
    };

    const removeScreenshot = (index: number) => {
        setScreenshots((prev) => prev.filter((_, i) => i !== index));
    };

    const resetScreenshots = () => setScreenshots([]);

    return {
        screenshots,
        takingScreenshot,
        fileInputRef,
        handleTakeScreenshot,
        handleFileUpload,
        removeScreenshot,
        resetScreenshots,
    };
}
