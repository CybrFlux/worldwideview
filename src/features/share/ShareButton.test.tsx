import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ShareButton } from "./ShareButton";
import { useStore } from "@/core/state/store";
import type { WWVDocument } from "@/core/document/schema";
import { WWV_DOC_VERSION } from "@/core/document/version";

const captureDocumentMock = vi.fn();

vi.mock("@/core/document/serialize", () => ({
    applyDocument: vi.fn(),
    captureDocument: () => captureDocumentMock(),
}));

function sampleDoc(): WWVDocument {
    return {
        v: WWV_DOC_VERSION,
        camera: { lat: 0, lon: 0, alt: 1000, heading: 0, pitch: -90, roll: 0 },
        time: {
            currentTime: "2026-07-05T00:00:00.000Z",
            timeWindow: "24h",
            isPlaybackMode: false,
            playbackSpeed: 1,
        },
        layers: [],
    };
}

describe("ShareButton", () => {
    let writeText: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        captureDocumentMock.mockReset();
        captureDocumentMock.mockReturnValue(sampleDoc());
        useStore.getState().clearErrorToast();
        window.location.hash = "";
        writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText },
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        window.location.hash = "";
    });

    it("should render an accessible share control", () => {
        render(<ShareButton />);
        expect(screen.getByRole("button", { name: /share this view/i })).toBeTruthy();
    });

    it("should copy a #v= link and flash a confirmation on click", async () => {
        render(<ShareButton />);
        fireEvent.click(screen.getByRole("button", { name: /share this view/i }));

        await waitFor(() => {
            expect(writeText).toHaveBeenCalledTimes(1);
        });
        expect(writeText.mock.calls[0]![0]).toContain("#v=");

        // Title flips to the copied-confirmation state.
        await waitFor(() => {
            expect(screen.getByRole("button", { name: /share this view/i }).getAttribute("title")).toMatch(
                /copied/i
            );
        });
        // No error toast on the happy path.
        expect(useStore.getState().errorToastMessage).toBeNull();
    });

    it("should surface an error toast when link creation fails", async () => {
        captureDocumentMock.mockImplementationOnce(() => {
            throw new Error("boom");
        });
        render(<ShareButton />);
        fireEvent.click(screen.getByRole("button", { name: /share this view/i }));

        await waitFor(() => {
            expect(useStore.getState().errorToastMessage).toMatch(/could not create a share link/i);
        });
    });

    it("should surface an error toast when the clipboard is blocked", async () => {
        writeText.mockRejectedValueOnce(new Error("denied"));
        render(<ShareButton />);
        fireEvent.click(screen.getByRole("button", { name: /share this view/i }));

        await waitFor(() => {
            expect(useStore.getState().errorToastMessage).toMatch(/clipboard/i);
        });
    });
});
