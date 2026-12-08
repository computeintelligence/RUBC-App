import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileWarning, Loader2 } from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// Church resources are uploaded as PDFs, images or plain text. They are drawn
// inside the app here instead of being handed to the browser's file viewer.

const PDF_PATTERN = /\.pdf($|[?#])/i;
const IMAGE_PATTERN = /\.(png|jpe?g|gif|webp|avif)($|[?#])/i;
const TEXT_PATTERN = /\.(txt|md|markdown|csv)($|[?#])/i;

export default function ResourcePreview({ url, title }) {
  if (!url) return null;
  if (PDF_PATTERN.test(url)) return <PdfDocument url={url} />;
  if (IMAGE_PATTERN.test(url)) {
    return (
      <img
        src={url}
        alt={title ? `${title} — page image` : "Resource"}
        className="mx-auto block w-full rounded-[12px] border border-[rgba(143,91,23,0.18)] bg-white"
      />
    );
  }
  if (TEXT_PATTERN.test(url)) return <TextDocument url={url} />;
  return (
    <p className="flex items-start gap-2 rounded-[14px] border border-dashed border-[rgba(143,91,23,0.28)] px-4 py-3 text-[12px] text-[#7d6c56]">
      <FileWarning className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
      This file can’t be shown in the app yet. Use Download to open it.
    </p>
  );
}

function PdfDocument({ url }) {
  const hostRef = useRef(null);
  const pdfRef = useRef(null);
  const renderTaskRef = useRef(null);
  const lastPageRef = useRef(0);
  const [status, setStatus] = useState("loading");
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  // Load the document once; the reader then moves through it a page at a time.
  useEffect(() => {
    let cancelled = false;
    pdfRef.current = null;
    renderTaskRef.current?.cancel?.();
    renderTaskRef.current = null;
    lastPageRef.current = 0;
    hostRef.current?.replaceChildren();
    setStatus("loading");
    setError("");
    setPageCount(0);
    setPage(1);

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const pdf = await pdfjs.getDocument({ url }).promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        setPageCount(pdf.numPages);
        setStatus("ready");
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError?.message || "This document couldn’t be opened.");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      pdfRef.current = null;
      renderTaskRef.current?.cancel?.();
      renderTaskRef.current = null;
    };
  }, [url]);

  // Draw the page the reader is on, replacing the previous one.
  useEffect(() => {
    const pdf = pdfRef.current;
    const host = hostRef.current;
    if (status !== "ready" || !pdf || !host) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const pdfPage = await pdf.getPage(page);
        if (cancelled) return;
        const available = host.clientWidth || 760;
        const width = Math.min(available, 860);
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: (width / base.width) * ratio });

        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.className =
          "block w-full rounded-[10px] bg-white shadow-[0_18px_40px_-34px_rgba(20,17,12,0.65)]";
        canvas.style.height = "auto";

        const task = pdfPage.render({ canvasContext: canvas.getContext("2d"), viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (cancelled) return;
        renderTaskRef.current = null;
        host.replaceChildren(canvas);
      } catch (renderError) {
        if (cancelled || renderError?.name === "RenderingCancelledException") return;
        setError(renderError?.message || "This document couldn’t be opened.");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel?.();
    };
  }, [page, status]);

  // Turning the page starts again at the top of it.
  useEffect(() => {
    if (!lastPageRef.current) {
      lastPageRef.current = page;
      return;
    }
    if (lastPageRef.current === page) return;
    lastPageRef.current = page;
    hostRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [page]);

  return (
    <div>
      {status === "loading" ? (
        <p className="mb-3 flex items-center gap-2 text-[11.5px] text-[#7d6c56]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Preparing the document…
        </p>
      ) : null}
      {status === "error" ? (
        <p role="alert" className="mb-3 flex items-start gap-2 rounded-[12px] bg-[rgba(194,65,12,0.1)] px-3 py-2 text-[12px] text-[var(--ivory-accent)]">
          <FileWarning className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
          {error}
        </p>
      ) : null}
      <div ref={hostRef} className="min-h-[220px]" />
      {status === "ready" && pageCount > 0 ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            className="pill-btn disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </button>
          <span className="text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7d6c56]">
            Page {page} of {pageCount}
          </span>
          <button
            type="button"
            className="pill-btn disabled:opacity-40"
            disabled={page >= pageCount}
            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
          >
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function TextDocument({ url }) {
  const [state, setState] = useState("loading");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setState("loading");
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error("This document couldn’t be opened.");
        return response.text();
      })
      .then((body) => {
        if (!alive) return;
        setText(body);
        setState("ready");
      })
      .catch((fetchError) => {
        if (!alive) return;
        setError(fetchError.message || "This document couldn’t be opened.");
        setState("error");
      });
    return () => {
      alive = false;
    };
  }, [url]);

  if (state === "loading") {
    return (
      <p className="flex items-center gap-2 text-[12px] text-[#7d6c56]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        Loading the document…
      </p>
    );
  }

  if (state === "error") {
    return (
      <p role="alert" className="flex items-start gap-2 rounded-[12px] bg-[rgba(194,65,12,0.1)] px-3 py-2 text-[12px] text-[var(--ivory-accent)]">
        <FileWarning className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
        {error}
      </p>
    );
  }

  return (
    <pre className="whitespace-pre-wrap rounded-[14px] border border-[rgba(143,91,23,0.18)] bg-white px-4 py-3 font-serifd text-[15px] leading-[1.75] text-cocoa">
      {text}
    </pre>
  );
}
