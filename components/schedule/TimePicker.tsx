"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { keepOptionVisible, panelClass, triggerClass, usePopover } from "./usePopover";

const SLOTS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export function formatTime12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export default function TimePicker({ id, value, onChange }: { id: string; value: string; onChange: (hhmm: string) => void }) {
  const { open, setOpen, close, rootRef, triggerRef } = usePopover();
  // A suggested slot can be off the half-hour grid (e.g. GMT+5:45), so keep the current value listed.
  const options = value && !SLOTS.includes(value) ? [...SLOTS, value].sort() : SLOTS;
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const openPicker = () => {
    const i = options.indexOf(value || "10:00");
    setActive(i < 0 ? 0 : i);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    keepOptionVisible(listRef.current, active);
  }, [open, active]);

  useEffect(() => {
    if (open) listRef.current?.focus({ preventScroll: true });
  }, [open]);

  const pick = (slot: string) => {
    onChange(slot);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(options[active]);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : openPicker())}
        className={triggerClass(open)}
      >
        <span className={value ? "text-flownex-white tabular-nums" : "text-flownex-white/40"}>{value ? formatTime12(value) : "Pick a time"}</span>
        <Clock className={`w-5 h-5 shrink-0 transition-colors ${open ? "text-flownex-pink" : "text-flownex-white/50"}`} aria-hidden="true" />
      </button>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-label="Choose a time"
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onKeyDown}
          className={`${panelClass} left-0 w-full min-w-[11rem] max-h-64 overflow-y-auto overscroll-contain p-1.5 focus:outline-none schedule-scroll`}
        >
          {options.map((slot, i) => (
            <li
              key={slot}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={slot === value}
              onClick={() => pick(slot)}
              onPointerMove={() => setActive(i)}
              className={`px-3 py-2.5 rounded-lg font-body text-sm tabular-nums cursor-pointer transition-colors ${
                slot === value ? "bg-flownex-pink text-white font-bold" : i === active ? "bg-flownex-white/10 text-flownex-white" : "text-flownex-white/80"
              }`}
            >
              {formatTime12(slot)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
