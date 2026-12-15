"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Globe, Search } from "lucide-react";
import { keepOptionVisible, panelClass, triggerClass, usePopover } from "./usePopover";

function offsetOf(tz: string) {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value === "GMT" ? "GMT+0" : part?.value || "";
  } catch {
    return "";
  }
}

// Browsers still list some zones under their old names (Chrome: "Asia/Calcutta"). Show and search the current name too.
const RENAMED: Record<string, string> = {
  "Asia/Calcutta": "Kolkata",
  "Asia/Katmandu": "Kathmandu",
  "Asia/Rangoon": "Yangon",
  "Asia/Saigon": "Ho Chi Minh City",
  "Europe/Kiev": "Kyiv",
  "Atlantic/Faeroe": "Faroe",
  "Africa/Asmera": "Asmara",
  "America/Godthab": "Nuuk",
};
const city = (tz: string) => RENAMED[tz] || (tz.split("/").pop() || tz).replace(/_/g, " ");
const region = (tz: string) => tz.split("/").slice(0, -1).join(" / ").replace(/_/g, " ");

export default function TimezonePicker({
  id,
  value,
  timezones,
  onChange,
}: {
  id: string;
  value: string;
  timezones: string[];
  onChange: (tz: string) => void;
}) {
  const { open, setOpen, close, rootRef, triggerRef } = usePopover();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Offsets are computed once the list exists (after mount), never during server render.
  const zones = useMemo(
    () => timezones.map((tz) => {
      const offset = offsetOf(tz);
      return { tz, offset, haystack: `${tz} ${tz.replace(/_/g, " ")} ${city(tz)} ${offset}`.toLowerCase() };
    }),
    [timezones],
  );

  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = terms.length ? zones.filter((z) => terms.every((t) => z.haystack.includes(t))) : zones;

  const openPicker = () => {
    setQuery("");
    const i = zones.findIndex((z) => z.tz === value);
    setActive(i < 0 ? 0 : i);
    setOpen(true);
  };

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    keepOptionVisible(listRef.current, active);
  }, [open, active, query]);

  const pick = (tz: string) => {
    onChange(tz);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.min(matches.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (matches[active]) pick(matches[active].tz);
    }
  };

  const current = zones.find((z) => z.tz === value);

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
        <span className="min-w-0 truncate">
          {value ? (
            <>
              <span className="text-flownex-white">{city(value)}</span>
              {current?.offset && <span className="ml-2 text-base text-flownex-white/50 tabular-nums">{current.offset}</span>}
            </>
          ) : (
            <span className="text-flownex-white/40">Pick a timezone</span>
          )}
        </span>
        <Globe className={`w-5 h-5 shrink-0 transition-colors ${open ? "text-flownex-pink" : "text-flownex-white/50"}`} aria-hidden="true" />
      </button>

      {open && (
        <div className={`${panelClass} left-0 md:left-auto md:right-0 w-full md:w-80 overflow-hidden`}>
          <div className="flex items-center gap-2 px-3 border-b border-flownex-white/10">
            <Search className="w-4 h-4 shrink-0 text-flownex-white/50" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={`${id}-list`}
              aria-activedescendant={matches[active] ? `${id}-opt-${active}` : undefined}
              aria-label="Search timezones"
              placeholder="Search city or GMT offset"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent py-3 font-body text-sm text-flownex-white placeholder:text-flownex-white/40 focus:outline-none"
            />
          </div>
          <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label="Timezones" className="relative max-h-64 overflow-y-auto overscroll-contain p-1.5 schedule-scroll">
            {matches.map((z, i) => (
              <li
                key={z.tz}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={z.tz === value}
                onClick={() => pick(z.tz)}
                onPointerMove={() => setActive(i)}
                className={`flex items-baseline justify-between gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                  z.tz === value ? "bg-flownex-pink text-white" : i === active ? "bg-flownex-white/10 text-flownex-white" : "text-flownex-white/80"
                }`}
              >
                <span className="min-w-0 truncate font-body text-sm">
                  {city(z.tz)}
                  {region(z.tz) && <span className={`ml-2 text-xs ${z.tz === value ? "text-white/80" : "text-flownex-white/40"}`}>{region(z.tz)}</span>}
                </span>
                <span className={`shrink-0 font-body text-xs tabular-nums ${z.tz === value ? "text-white/90" : "text-flownex-white/50"}`}>{z.offset}</span>
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-3 py-6 text-center font-body text-sm text-flownex-white/50">No timezone matches &ldquo;{query}&rdquo;</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
