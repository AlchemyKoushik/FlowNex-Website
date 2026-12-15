"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { panelClass, triggerClass, usePopover } from "./usePopover";

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatLong(iso: string) {
  return fromIso(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export default function DatePicker({ id, value, onChange }: { id: string; value: string; onChange: (iso: string) => void }) {
  const { open, setOpen, close, rootRef, triggerRef } = usePopover();
  const [focused, setFocused] = useState<Date | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Built only while open, so nothing date-dependent renders on the server.
  const today = open ? fromIso(toIso(new Date())) : null;

  const openPicker = () => {
    const start = value ? fromIso(value) : fromIso(toIso(new Date()));
    setFocused(start);
    setOpen(true);
  };

  useEffect(() => {
    if (!open || !focused) return;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${toIso(focused)}"]`)?.focus({ preventScroll: true });
  }, [open, focused]);

  const isOpen = open && !!focused && !!today;
  const anchor = focused ?? new Date(2000, 0, 1);
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const gridStart = addDays(monthStart, -monthStart.getDay());
  const days = isOpen ? Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)) : [];
  const canGoBack = !!today && monthStart > new Date(today.getFullYear(), today.getMonth(), 1);

  const move = (next: Date) => setFocused(today && next < today ? today : next);
  const pick = (d: Date) => {
    onChange(toIso(d));
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!focused) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(addDays(focused, -1)),
      ArrowRight: () => move(addDays(focused, 1)),
      ArrowUp: () => move(addDays(focused, -7)),
      ArrowDown: () => move(addDays(focused, 7)),
      PageUp: () => move(new Date(focused.getFullYear(), focused.getMonth() - 1, focused.getDate())),
      PageDown: () => move(new Date(focused.getFullYear(), focused.getMonth() + 1, focused.getDate())),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : openPicker())}
        className={triggerClass(isOpen)}
      >
        <span className={value ? "text-flownex-white" : "text-flownex-white/40"}>{value ? formatLong(value) : "Pick a date"}</span>
        <CalendarDays className={`w-5 h-5 shrink-0 transition-colors ${isOpen ? "text-flownex-pink" : "text-flownex-white/50"}`} aria-hidden="true" />
      </button>

      {isOpen && focused && today && (
      <div role="dialog" aria-label="Choose a date" className={`${panelClass} left-0 w-[min(20rem,calc(100vw-3rem))] p-4`}>
        <div className="flex items-center justify-between mb-3">
          <button
            type="button"
            onClick={() => move(new Date(focused.getFullYear(), focused.getMonth() - 1, 1))}
            disabled={!canGoBack}
            aria-label="Previous month"
            className="w-9 h-9 rounded-full flex items-center justify-center text-flownex-white/70 hover:bg-flownex-white/10 hover:text-flownex-white disabled:opacity-25 disabled:hover:bg-transparent transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <p className="font-body text-sm font-bold uppercase tracking-wider text-flownex-white" aria-live="polite">
            {monthStart.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </p>
          <button
            type="button"
            onClick={() => move(new Date(focused.getFullYear(), focused.getMonth() + 1, 1))}
            aria-label="Next month"
            className="w-9 h-9 rounded-full flex items-center justify-center text-flownex-white/70 hover:bg-flownex-white/10 hover:text-flownex-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 mb-1" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <span key={d} className="h-8 flex items-center justify-center font-body text-[11px] font-bold uppercase tracking-wider text-flownex-white/40">{d}</span>
          ))}
        </div>

        <div ref={gridRef} className="grid grid-cols-7 gap-y-1" onKeyDown={onKeyDown}>
          {days.map((d) => {
            const iso = toIso(d);
            const inMonth = d.getMonth() === monthStart.getMonth();
            const past = d < today;
            const selected = iso === value;
            const isToday = iso === toIso(today);
            const isFocused = iso === toIso(focused);
            return (
              <button
                key={iso}
                type="button"
                data-date={iso}
                tabIndex={isFocused ? 0 : -1}
                disabled={past}
                aria-pressed={selected}
                aria-label={d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                onClick={() => pick(d)}
                className={`relative h-10 rounded-full font-body text-sm tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-flownex-pink ${
                  selected
                    ? "bg-flownex-pink text-white font-bold"
                    : past
                      ? "text-flownex-white/20 cursor-not-allowed"
                      : inMonth
                        ? "text-flownex-white hover:bg-flownex-white/10"
                        : "text-flownex-white/40 hover:bg-flownex-white/10"
                }`}
              >
                {d.getDate()}
                {isToday && !selected && <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-flownex-pink" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
