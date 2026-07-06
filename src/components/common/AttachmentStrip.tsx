"use client";

/**
 * @file AttachmentStrip.tsx
 * @description Screenshot preview thumbnails plus the "Take screenshot" /
 * "Upload image" action row for the feedback dialog. Extracted from
 * FeedbackDialog.tsx.
 * @module src/components/common
 */

import type { ChangeEvent } from "react";
import { X, Paperclip, Upload } from "lucide-react";
import Image from "next/image";
import styles from "./FeedbackDialog.module.css";

interface AttachmentStripProps {
    screenshots: string[];
    fileInputRef: React.RefObject<HTMLInputElement | null>;
    onTakeScreenshot: () => void;
    onUploadClick: () => void;
    onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
    onRemove: (index: number) => void;
}

/**
 * @component AttachmentStrip
 * @description Renders existing screenshot previews and the capture/upload controls.
 */
export function AttachmentStrip({
    screenshots, fileInputRef, onTakeScreenshot, onUploadClick, onFileChange, onRemove,
}: AttachmentStripProps) {
    return (
      <>
        {screenshots.length > 0 && (
          <div className={styles.previewList}>
            {screenshots.map((src, i) => (
              <div key={i} className={styles.previewContainer}>
                <Image
                  src={src}
                  alt={`Screenshot ${i + 1}`}
                  className={styles.previewImage}
                  width={100}
                  height={60}
                  unoptimized
                />
                <button
                  type="button"
                  className={styles.removeScreenshot}
                  onClick={() => onRemove(i)}
                  title="Remove screenshot"
                >
                  <X size={10} strokeWidth={3} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className={styles.actionRow}>
          <button type="button" className={styles.attachAction} onClick={onTakeScreenshot}>
            <Paperclip size={16} />
            <span>Take screenshot</span>
          </button>
          <button type="button" className={styles.attachAction} onClick={onUploadClick}>
            <Upload size={16} />
            <span>Upload image</span>
          </button>
          <input
            type="file"
            accept="image/*"
            multiple
            ref={fileInputRef}
            style={{ display: "none" }}
            onChange={onFileChange}
          />
        </div>
      </>
    );
}
