"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const format = (seconds: number) => {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

// Plays a lead's voice note. Recordings from Chrome's MediaRecorder carry no duration, so on load we seek far past
// the end once: the browser then works out the real length, and we jump back to the start.
export default function VoiceNotePlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const probing = useRef(false);

  const onLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    else {
      probing.current = true;
      audio.currentTime = 1e7;
    }
  };

  const onDurationChange = () => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    setDuration(audio.duration);
    if (probing.current) {
      probing.current = false;
      audio.currentTime = 0;
    }
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) audio.pause();
    else audio.play().catch(() => setFailed(true));
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    audio.currentTime = Math.min(duration, Math.max(0, ((e.clientX - rect.left) / rect.width) * duration));
  };

  if (failed) {
    return <p className="font-body text-sm text-red-400">This voice note couldn&apos;t be played here. Use Download instead.</p>;
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="w-14 h-14 rounded-full bg-flownex-pink text-white flex items-center justify-center shrink-0 hover:bg-flownex-pink-light transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-flownex-black"
      >
        {playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 ml-0.5 fill-current" />}
      </button>
      <div className="flex-1 min-w-0">
        <div
          role="slider"
          aria-label="Playback position"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(current)}
          aria-valuetext={`${format(current)} of ${format(duration)}`}
          tabIndex={0}
          onClick={seek}
          onKeyDown={(e) => {
            const audio = audioRef.current;
            if (!audio || !duration) return;
            if (e.key === "ArrowRight") audio.currentTime = Math.min(duration, audio.currentTime + 5);
            if (e.key === "ArrowLeft") audio.currentTime = Math.max(0, audio.currentTime - 5);
          }}
          className="py-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-flownex-pink rounded"
        >
          <div className="h-1.5 rounded-full bg-flownex-white/10 overflow-hidden">
            <div
              className="h-full w-full rounded-full bg-flownex-pink origin-left"
              style={{ transform: `scaleX(${duration ? Math.min(1, current / duration) : 0})` }}
            />
          </div>
        </div>
        <p className="mt-1 font-body text-xs tabular-nums text-flownex-white/60">
          {format(current)} / {duration ? format(duration) : "–:––"}
        </p>
      </div>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onDurationChange={onDurationChange}
        onTimeUpdate={(e) => {
          if (!probing.current) setCurrent(e.currentTarget.currentTime);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
