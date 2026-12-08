import { useRef, useState } from "react";
import { ChevronsRight } from "lucide-react";

// Swipe-to-get-started slider. Draggable knob, also tappable and keyboard operable.
export default function SwipeToStart({ onComplete, className = "" }) {
  const trackRef = useRef(null);
  const startX = useRef(0);
  const dragging = useRef(false);
  const [dx, setDx] = useState(0);

  const maxOffset = () => {
    const track = trackRef.current;
    if (!track) return 200;
    return Math.max(0, track.clientWidth - 82);
  };

  const onDown = (e) => {
    dragging.current = true;
    startX.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onMove = (e) => {
    if (!dragging.current) return;
    const next = e.clientX - startX.current;
    setDx(Math.max(0, Math.min(next, maxOffset())));
  };

  const onUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    if (dx > maxOffset() * 0.6) onComplete();
    setDx(0);
  };

  return (
    <div className={className}>
      <button
        ref={trackRef}
        type="button"
        onClick={onComplete}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onComplete();
          }
        }}
        aria-label="Swipe or press to get started"
        className="relative flex h-[60px] w-full items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--surface-2)] pl-12 pr-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mu"
      >
        <span aria-hidden="true">Swipe to get started</span>
        <span
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onClick={(e) => e.stopPropagation()}
          style={{ transform: `translateX(${dx}px)` }}
          className="absolute left-[5px] top-[5px] flex h-[50px] w-[72px] cursor-grab touch-none items-center justify-center rounded-full bg-ink text-[#f5e6c8] active:cursor-grabbing"
        >
          <ChevronsRight className="h-5 w-5" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
}