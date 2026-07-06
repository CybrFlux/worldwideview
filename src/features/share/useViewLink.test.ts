import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useViewLink } from "./useViewLink";
import { encodeViewLink } from "./encodeViewLink";
import type { WWVDocument } from "@/core/document/schema";
import { WWV_DOC_VERSION } from "@/core/document/version";

const applyDocumentMock = vi.fn();
const captureDocumentMock = vi.fn();

vi.mock("@/core/document/serialize", () => ({
    applyDocument: (...args: unknown[]) => applyDocumentMock(...args),
    captureDocument: () => captureDocumentMock(),
}));

function sampleDoc(): WWVDocument {
    return {
        v: WWV_DOC_VERSION,
        camera: { lat: 12, lon: 34, alt: 100_000, heading: 0, pitch: -90, roll: 0 },
        time: {
            currentTime: "2026-07-05T00:00:00.000Z",
            timeWindow: "24h",
            isPlaybackMode: false,
            playbackSpeed: 1,
        },
        layers: [{ pluginId: "aviation", enabled: true }],
    };
}

function setHash(hash: string): void {
    window.location.hash = hash;
}

describe("useViewLink — mount apply", () => {
    beforeEach(() => {
        applyDocumentMock.mockReset();
        captureDocumentMock.mockReset();
        setHash("");
    });

    afterEach(() => {
        setHash("");
        vi.restoreAllMocks();
    });

    it("should not apply anything when there is no #v= fragment", async () => {
        renderHook(() => useViewLink());
        await act(async () => {});
        expect(applyDocumentMock).not.toHaveBeenCalled();
    });

    it("should decode a #v= fragment and apply the document on mount", async () => {
        const doc = sampleDoc();
        const encoded = await encodeViewLink(doc);
        setHash(`#v=${encoded}`);

        renderHook(() => useViewLink());
        await act(async () => {});

        expect(applyDocumentMock).toHaveBeenCalledTimes(1);
        expect(applyDocumentMock).toHaveBeenCalledWith(doc);
    });

    it("should ignore a malformed #v= fragment without applying or throwing", async () => {
        setHash("#v=1d!!!garbage!!!");
        renderHook(() => useViewLink());
        await act(async () => {});
        expect(applyDocumentMock).not.toHaveBeenCalled();
    });

    it("should not apply when applyOnMount is false", async () => {
        const encoded = await encodeViewLink(sampleDoc());
        setHash(`#v=${encoded}`);
        renderHook(() => useViewLink({ applyOnMount: false }));
        await act(async () => {});
        expect(applyDocumentMock).not.toHaveBeenCalled();
    });

    it("should find the v= param among multiple &-joined fragment params", async () => {
        const doc = sampleDoc();
        const encoded = await encodeViewLink(doc);
        setHash(`#foo=bar&v=${encoded}`);

        renderHook(() => useViewLink());
        await act(async () => {});
        expect(applyDocumentMock).toHaveBeenCalledWith(doc);
    });
});

describe("useViewLink — createShareLink", () => {
    let writeText: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        applyDocumentMock.mockReset();
        captureDocumentMock.mockReset();
        captureDocumentMock.mockReturnValue(sampleDoc());
        setHash("");
        writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText },
        });
    });

    afterEach(() => {
        setHash("");
        vi.restoreAllMocks();
    });

    it("should capture, encode, copy, and return a #v= url", async () => {
        const { result } = renderHook(() => useViewLink({ applyOnMount: false }));

        let outcome: Awaited<ReturnType<typeof result.current.createShareLink>> | undefined;
        await act(async () => {
            outcome = await result.current.createShareLink();
        });

        expect(captureDocumentMock).toHaveBeenCalledTimes(1);
        expect(outcome?.ok).toBe(true);
        if (outcome?.ok) {
            expect(outcome.copied).toBe(true);
            expect(outcome.url).toContain("#v=");
            expect(writeText).toHaveBeenCalledWith(outcome.url);
        }
    });

    it("should return ok with copied=false when the clipboard write is blocked", async () => {
        writeText.mockRejectedValueOnce(new Error("denied"));
        const { result } = renderHook(() => useViewLink({ applyOnMount: false }));

        let outcome: Awaited<ReturnType<typeof result.current.createShareLink>> | undefined;
        await act(async () => {
            outcome = await result.current.createShareLink();
        });

        expect(outcome?.ok).toBe(true);
        if (outcome?.ok) {
            expect(outcome.copied).toBe(false);
            expect(outcome.url).toContain("#v=");
        }
    });

    it("should return an error result when capture throws, without throwing", async () => {
        captureDocumentMock.mockImplementationOnce(() => {
            throw new Error("no store");
        });
        const { result } = renderHook(() => useViewLink({ applyOnMount: false }));

        let outcome: Awaited<ReturnType<typeof result.current.createShareLink>> | undefined;
        await act(async () => {
            outcome = await result.current.createShareLink();
        });

        expect(outcome?.ok).toBe(false);
        if (outcome && !outcome.ok) {
            expect(outcome.error).toContain("no store");
        }
    });

    it("should produce a link that round-trips back to the captured document", async () => {
        const { result } = renderHook(() => useViewLink({ applyOnMount: false }));

        let outcome: Awaited<ReturnType<typeof result.current.createShareLink>> | undefined;
        await act(async () => {
            outcome = await result.current.createShareLink();
        });

        // Feed the produced URL back through a fresh mount and assert applyDocument
        // receives the same document we captured.
        if (outcome?.ok) {
            const fragment = outcome.url.slice(outcome.url.indexOf("#"));
            setHash(fragment);
            applyDocumentMock.mockReset();
            renderHook(() => useViewLink());
            await act(async () => {});
            expect(applyDocumentMock).toHaveBeenCalledWith(sampleDoc());
        }
    });
});
