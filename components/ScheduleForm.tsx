"use client";

import React, { useState, useRef, useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Mic, Keyboard, Square, Play, RotateCcw, Check, ArrowRight, Loader2, Pause, Clock, AlertCircle } from 'lucide-react';
import { submitMeetingRequest, MeetingRequestPayload, checkAvailability, AlternativeSlot } from '@/lib/api';
import DatePicker from '@/components/schedule/DatePicker';
import TimePicker from '@/components/schedule/TimePicker';
import TimezonePicker from '@/components/schedule/TimezonePicker';

const METER_BARS = 32;

function listTimezones(current: string): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const zones = intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : [];
  return zones.includes(current) ? zones : [current, ...zones];
}

export default function ScheduleForm() {
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    preferredDate: '',
    preferredTime: '',
    // Filled in after mount: the server's timezone differs from the visitor's, and rendering it here caused a hydration mismatch.
    timezone: '',
    problem: '',
    website: '',
  });

  // Availability State
  const [availabilityStatus, setAvailabilityStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle');
  const [alternatives, setAlternatives] = useState<AlternativeSlot[]>([]);
  const [confirmedTime, setConfirmedTime] = useState<{ date: string; time: string; timezone: string } | null>(null);
  const [timezones, setTimezones] = useState<string[]>([]);

  // Browser-only: default the timezone to the visitor's own.
  useEffect(() => {
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setTimezones(listTimezones(browserTz));
    setFormData(prev => ({ ...prev, timezone: prev.timezone || browserTz }));
  }, []);

  // Voice Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playedSeconds, setPlayedSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  // The visitor describes the problem one way: a voice note or typed text. Only the chosen one is submitted.
  const [problemMode, setProblemMode] = useState<'voice' | 'text'>('voice');

  // Submission State
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [successData, setSuccessData] = useState<any>(null);

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const meterBarsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Focus effect for form sections
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    
    if (containerRef.current) {
      const ctx = gsap.context(() => {
        const sections = gsap.utils.toArray<HTMLElement>('.form-section');
        
        sections.forEach((section) => {
          gsap.fromTo(
            section,
            { opacity: 0, y: 50 },
            {
              opacity: 1,
              y: 0,
              duration: 1,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: section,
                start: 'top 85%',
                toggleActions: 'play none none reverse',
              },
            }
          );
        });
      }, containerRef);
      
      return () => ctx.revert();
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const setSlotField = (name: 'preferredDate' | 'preferredTime' | 'timezone', value: string) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    setAvailabilityStatus('idle');
    setConfirmedTime(null);
  };

  // Once the time is confirmed, the rest of the form appears: bring it into view.
  useEffect(() => {
    if (availabilityStatus === 'available') {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [availabilityStatus]);

  // Availability Check
  const isTimeValid = formData.preferredDate && formData.preferredTime && formData.timezone;
  
  const handleCheckAvailability = async () => {
    if (!isTimeValid) return;
    setAvailabilityStatus('checking');
    setErrorMsg(null);
    try {
      const response = await checkAvailability({
        date: formData.preferredDate,
        time: formData.preferredTime,
        timezone: formData.timezone
      });
      if (!response.success) {
        setAvailabilityStatus('idle');
        setErrorMsg(response.message || "We couldn't check availability right now. Please try again.");
        return;
      }
      if (response.available) {
        setAvailabilityStatus('available');
        setConfirmedTime({ date: formData.preferredDate, time: formData.preferredTime, timezone: formData.timezone });
      } else {
        setAvailabilityStatus('unavailable');
        setAlternatives(response.alternativeDetails || []);
        setConfirmedTime(null);
      }
    } catch {
      setAvailabilityStatus('idle');
      setErrorMsg("We couldn't check availability right now. Please try again.");
    }
  };

  const selectAlternative = (time: string) => {
    setFormData(prev => ({ ...prev, preferredTime: time }));
    setAvailabilityStatus('idle');
  };

  // Recording functionality
  const startRecording = async () => {
    try {
      setMicError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      startMeter(stream);

      timerIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setMicError("We couldn't use your microphone. Allow access in your browser, or switch to Text.");
    }
  };

  // Level meter: a rolling history of the microphone's loudness, drawn straight onto the bars (no re-renders).
  const startMeter = (stream: MediaStream) => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const levels: number[] = new Array(METER_BARS).fill(0);
    let frame = 0;
    let last = 0;
    const tick = (t: number) => {
      frame = requestAnimationFrame(tick);
      if (t - last < 70) return;
      last = t;
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += ((v - 128) / 128) ** 2;
      levels.shift();
      levels.push(Math.min(1, Math.sqrt(sum / samples.length) * 5));
      meterBarsRef.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleY(${Math.max(0.08, levels[i])})`;
      });
    };
    frame = requestAnimationFrame(tick);
    stopMeterRef.current = () => {
      cancelAnimationFrame(frame);
      ctx.close();
      stopMeterRef.current = null;
    };
  };

  useEffect(() => () => {
    stopMeterRef.current?.();
    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
  }, []);

  const stopRecording = () => {
    stopMeterRef.current?.();
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    }
  };

  const deleteRecording = () => {
    audioPlayerRef.current?.pause();
    setIsPlaying(false);
    setPlayedSeconds(0);
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecordingTime(0);
  };

  const togglePlayback = () => {
    const audio = audioPlayerRef.current;
    if (!audio || !audioUrl) return;
    if (isPlaying) audio.pause();
    else audio.play().catch(() => setIsPlaying(false));
  };

  const formatTime = (seconds: number) => {
    const total = Math.floor(seconds);
    return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
  };

  // Submit Handler
  const isSubmitValid = !!(
    formData.name && 
    formData.email && 
    confirmedTime && 
    formData.preferredDate === confirmedTime.date && 
    formData.preferredTime === confirmedTime.time &&
    formData.timezone === confirmedTime.timezone &&
    (problemMode === 'text' ? formData.problem.trim() !== '' : audioBlob !== null && !isRecording)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSubmitValid) return;
    setStatus('submitting');
    setErrorMsg(null);
    
    try {
      const payload: MeetingRequestPayload = {
        ...formData,
        problem: problemMode === 'text' ? formData.problem : '',
        voiceRecording: problemMode === 'voice' ? audioBlob : null
      };
      
      const response = await submitMeetingRequest(payload);
      
      if (response.success) {
        setSuccessData(response);
        setStatus('success');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        if (response.error === 'slot_unavailable') {
            setAvailabilityStatus('idle');
            setAlternatives([]);
            setConfirmedTime(null);
            setStatus('idle');
            setErrorMsg("That time was just taken.");
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            setStatus('error');
            setErrorMsg(response.message || "Network / Server Error. Please try again.");
        }
      }
    } catch (error) {
      console.error(error);
      setStatus('error');
      setErrorMsg("Network / Server Error. Please try again.");
    }
  };

  if (status === 'success' && successData) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-6" ref={containerRef}>
        <div className="w-16 h-16 rounded-full bg-flownex-pink/20 flex items-center justify-center mb-8 border border-flownex-pink shadow-[0_0_20px_rgba(255,42,109,0.3)]">
          <Check className="w-8 h-8 text-flownex-pink" />
        </div>
        <h2 className="font-headline text-4xl md:text-6xl font-bold uppercase tracking-wider text-flownex-white mb-4">
          REQUEST RECEIVED.
        </h2>
        <p className="font-body text-flownex-white/70 text-lg mb-2">
          You&apos;re booked. The invite with your meeting link is on its way to {formData.email}.
        </p>
        {successData.leadId && (
            <div className="inline-block px-4 py-1 border border-flownex-white/20 rounded-full font-mono text-sm text-flownex-pink font-bold mb-8 shadow-[0_0_10px_rgba(255,42,109,0.1)]">
            Reference ID: {successData.leadId}
            </div>
        )}
        
        <div className="w-full max-w-md mx-auto bg-flownex-white/5 border border-flownex-white/10 rounded-2xl p-6 text-left mb-16">
            <h3 className="font-body text-sm font-bold uppercase tracking-wider text-flownex-white/50 mb-4 border-b border-flownex-white/10 pb-2">Meeting Details</h3>
            <div className="space-y-3">
                <div className="flex justify-between">
                    <span className="font-body text-flownex-white/70 text-sm">Date</span>
                    <span className="font-body text-flownex-white font-bold text-sm">{formData.preferredDate}</span>
                </div>
                <div className="flex justify-between">
                    <span className="font-body text-flownex-white/70 text-sm">Time</span>
                    <span className="font-body text-flownex-white font-bold text-sm">{formData.preferredTime}</span>
                </div>
                <div className="flex justify-between">
                    <span className="font-body text-flownex-white/70 text-sm">Timezone</span>
                    <span className="font-body text-flownex-white font-bold text-sm">{formData.timezone}</span>
                </div>
                <div className="flex justify-between">
                    <span className="font-body text-flownex-white/70 text-sm">With</span>
                    <span className="font-body text-flownex-white font-bold text-sm">The FlowNex team</span>
                </div>
                <div className="flex justify-between">
                    <span className="font-body text-flownex-white/70 text-sm">Status</span>
                    <span className="font-body text-flownex-pink font-bold text-sm uppercase">Confirmed</span>
                </div>
                {successData.meetingLink && (
                     <div className="flex justify-between items-center mt-4 pt-4 border-t border-flownex-white/10">
                        <span className="font-body text-flownex-white/70 text-sm">Meeting Link</span>
                        <a href={successData.meetingLink} target="_blank" rel="noopener noreferrer" className="font-body text-flownex-pink hover:text-flownex-pink-light font-bold text-sm underline truncate max-w-[200px]">Join Meeting</a>
                    </div>
                )}
            </div>
        </div>

      </div>
    );
  }

  return (
    <div className="w-full" ref={containerRef}>
      <form onSubmit={handleSubmit} className="space-y-16 md:space-y-24">
        {/* Honeypot for bots: hidden from people and screen readers. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" value={formData.website} onChange={handleInputChange} />
          </label>
        </div>
        {/* Section 01: from xl up it fills the first screen, centred beside the heading (!mt-0 cancels the form's space-y gap after the hidden honeypot) */}
        <section className="form-section space-y-8 xl:!mt-0 xl:min-h-svh xl:flex xl:flex-col xl:justify-center">
          <h2 className="font-headline text-flownex-pink text-lg font-bold tracking-widest uppercase border-b border-flownex-white/10 pb-4">
            WHEN SHOULD WE TALK?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex flex-col gap-2">
              <label htmlFor="schedule-date" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">Preferred Date</label>
              <DatePicker id="schedule-date" value={formData.preferredDate} onChange={(v) => setSlotField('preferredDate', v)} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="schedule-time" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">Preferred Time</label>
              <TimePicker id="schedule-time" value={formData.preferredTime} onChange={(v) => setSlotField('preferredTime', v)} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="schedule-timezone" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">Timezone</label>
              <TimezonePicker id="schedule-timezone" value={formData.timezone} timezones={timezones} onChange={(v) => setSlotField('timezone', v)} />
            </div>
          </div>
          
          <div className="flex flex-col items-start gap-4 mt-6">
            <button
              type="button"
              onClick={handleCheckAvailability}
              disabled={!isTimeValid || availabilityStatus === 'checking' || availabilityStatus === 'available'}
              className={`group relative inline-flex items-center gap-2 px-6 py-3 rounded-full transition-all duration-300 font-body text-xs font-bold tracking-wider uppercase border ${
                  !isTimeValid ? 'border-flownex-white/10 text-flownex-white/30 cursor-not-allowed bg-transparent' : 
                  availabilityStatus === 'available' ? 'border-green-500/50 bg-green-500/10 text-green-400' :
                  'border-flownex-pink text-flownex-pink hover:bg-flownex-pink hover:text-white shadow-[0_0_15px_rgba(255,42,109,0.2)] hover:shadow-[0_0_25px_rgba(255,42,109,0.5)]'
              }`}
            >
              {availabilityStatus === 'checking' && <Loader2 className="w-4 h-4 animate-spin" />}
              {availabilityStatus === 'available' && <Check className="w-4 h-4" />}
              {availabilityStatus === 'idle' && <Clock className="w-4 h-4" />}
              {availabilityStatus === 'unavailable' && <Clock className="w-4 h-4" />}
              <span>
                  {availabilityStatus === 'checking' ? 'CHECKING...' : 
                   availabilityStatus === 'available' ? 'TIME CONFIRMED' : 'CHECK AVAILABILITY'}
              </span>
            </button>
            
            {/* Availability Messaging */}
            {availabilityStatus === 'available' && (
                <div className="flex items-center gap-2 text-green-400 font-body text-sm mt-2">
                    <Check className="w-4 h-4" />
                    <span>Our team is free at that time. Let&apos;s talk.</span>
                </div>
            )}
            
            {availabilityStatus === 'unavailable' && (
                <div className="flex flex-col gap-4 mt-2 w-full">
                    <div className="flex items-start gap-2 text-red-400 font-body text-sm">
                        <AlertCircle className="w-4 h-4 mt-0.5" />
                        <span>
                          {alternatives.length > 0
                            ? "Oops, that time isn't available."
                            : "Oops, we're not free that day (we take calls 10:00 AM to 7:00 PM IST). Try another date."}
                        </span>
                    </div>
                    {alternatives.length > 0 && (
                        <div className="bg-flownex-white/5 border border-flownex-white/10 rounded-xl p-5">
                            <p className="font-body text-sm text-flownex-white/70 mb-4">
                                Our team is available at:
                            </p>
                            <div className="flex flex-wrap gap-3">
                                {alternatives.map((alt) => (
                                    <button
                                        key={alt.time}
                                        type="button"
                                        onClick={() => selectAlternative(alt.time)}
                                        className="px-4 py-2 rounded-full border border-flownex-white/20 text-flownex-white text-sm font-body hover:bg-flownex-white/10 hover:border-flownex-white transition-all"
                                    >
                                        {alt.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
            
             {errorMsg && status !== 'error' && availabilityStatus === 'idle' && (
                 <div className="flex flex-col gap-4 mt-2 w-full">
                    <div className="flex items-start gap-2 text-red-400 font-body text-sm">
                        <AlertCircle className="w-4 h-4 mt-0.5" />
                        <span>{errorMsg}</span>
                    </div>
                 </div>
             )}
          </div>
        </section>

        {/* Sections 02-03 and Submit appear only once the time is confirmed. */}
        {availabilityStatus === 'available' && (
        <div className="space-y-16 md:space-y-24 animate-reveal">
        {/* Section 02 */}
        <section ref={detailsRef} className="space-y-8 scroll-mt-28">
          <h2 className="font-headline text-flownex-pink text-lg font-bold tracking-widest uppercase border-b border-flownex-white/10 pb-4">
            YOUR DETAILS
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="flex flex-col gap-2">
              <label htmlFor="schedule-name" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">Full Name</label>
              <input 
                required
                id="schedule-name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                type="text" 
                autoComplete="name"
                className="bg-transparent border-b border-flownex-white/20 pb-3 font-body text-lg text-flownex-white focus:outline-none focus:border-flownex-pink transition-colors rounded-none placeholder:text-flownex-white/40"
                placeholder="Jane Doe"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="schedule-email" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">Email Address</label>
              <input 
                required
                id="schedule-email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                type="email" 
                autoComplete="email"
                className="bg-transparent border-b border-flownex-white/20 pb-3 font-body text-lg text-flownex-white focus:outline-none focus:border-flownex-pink transition-colors rounded-none placeholder:text-flownex-white/40"
                placeholder="jane@company.com"
              />
            </div>
          </div>
        </section>

        {/* Section 03 */}
        <section className="space-y-8">
          <h2 className="font-headline text-flownex-pink text-lg font-bold tracking-widest uppercase border-b border-flownex-white/10 pb-4">
            TELL US WHAT&apos;S GOING ON
          </h2>
          
          {/* Voice or Text: the visitor picks one */}
          <div role="radiogroup" aria-label="How would you like to describe your problem?" className="grid grid-cols-2 gap-1 p-1 rounded-full border border-flownex-white/10 max-w-xs">
            {([['voice', 'VOICE', Mic], ['text', 'TEXT', Keyboard]] as const).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={problemMode === mode}
                disabled={isRecording}
                onClick={() => setProblemMode(mode)}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-body text-xs font-bold uppercase tracking-wider transition-colors duration-200 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-flownex-pink focus-visible:ring-offset-2 focus-visible:ring-offset-flownex-black ${
                  problemMode === mode ? 'bg-flownex-pink text-white' : 'text-flownex-white/60 hover:text-flownex-white hover:bg-flownex-white/5'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Voice Interface */}
          {problemMode === 'voice' && (
          <div className="rounded-2xl border border-flownex-white/10 bg-flownex-white/[0.03] p-6 md:p-8">
            {!isRecording && !audioUrl && (
              <div className="flex flex-col items-center text-center">
                <button
                  type="button"
                  onClick={startRecording}
                  aria-label="Record a voice note"
                  className="w-16 h-16 rounded-full bg-flownex-pink text-white hover:bg-flownex-pink-light active:scale-95 transition-[background-color,transform] duration-200 flex items-center justify-center mb-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-flownex-black"
                >
                  <Mic className="w-6 h-6" />
                </button>
                <h3 className="font-body font-bold text-sm uppercase tracking-wider mb-2">SPEAK YOUR PROBLEM</h3>
                <p className="font-body text-sm text-flownex-white/60 max-w-xs">
                  Save time typing. Just record what you&apos;re struggling with, then submit.
                </p>
                {micError && (
                  <p role="alert" className="mt-4 flex items-start gap-2 text-left font-body text-sm text-red-400 max-w-sm">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{micError}</span>
                  </p>
                )}
              </div>
            )}

            {isRecording && (
              <div className="flex flex-col items-center text-center">
                <div className="flex items-center gap-2 mb-5" role="status">
                  <span className="w-2 h-2 rounded-full bg-flownex-pink animate-pulse" aria-hidden="true" />
                  <span className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/70">Recording</span>
                  <span className="font-body text-sm tabular-nums text-flownex-white">{formatTime(recordingTime)}</span>
                </div>
                <div className="flex items-center justify-center gap-[3px] h-14 w-full max-w-sm mb-6" aria-hidden="true">
                  {Array.from({ length: METER_BARS }, (_, i) => (
                    <span
                      key={i}
                      ref={(el) => { meterBarsRef.current[i] = el; }}
                      className="flex-1 max-w-[6px] h-full rounded-full bg-flownex-pink transition-transform duration-75"
                      style={{ transform: 'scaleY(0.08)' }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="flex items-center gap-2 px-6 py-3 rounded-full bg-white text-black hover:bg-flownex-off-white transition-colors duration-200 font-body text-xs font-bold uppercase tracking-wider focus:outline-none focus-visible:ring-2 focus-visible:ring-flownex-pink focus-visible:ring-offset-2 focus-visible:ring-offset-flownex-black"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>STOP RECORDING</span>
                </button>
              </div>
            )}

            {audioUrl && !isRecording && (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={isPlaying ? "Pause voice note" : "Play voice note"}
                  className="w-11 h-11 rounded-full bg-flownex-pink text-white flex items-center justify-center hover:bg-flownex-pink-light transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-flownex-black"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
                </button>

                <div className="flex-1 min-w-0">
                  <p className="font-body text-sm font-bold text-flownex-white mb-2">Your voice note</p>
                  <div className="flex items-center gap-3">
                    <div className="h-1 flex-1 rounded-full bg-flownex-white/10 overflow-hidden">
                      <div
                        className="h-full w-full rounded-full bg-flownex-pink origin-left"
                        style={{ transform: `scaleX(${recordingTime ? Math.min(1, playedSeconds / recordingTime) : 0})` }}
                      />
                    </div>
                    <span className="shrink-0 font-body text-xs tabular-nums text-flownex-white/60">
                      {formatTime(playedSeconds)} / {formatTime(Math.max(1, recordingTime))}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={deleteRecording}
                  aria-label="Record again"
                  className="shrink-0 flex items-center gap-2 h-11 px-3 sm:px-4 rounded-full border border-flownex-white/15 text-flownex-white/70 hover:text-flownex-white hover:border-flownex-white/40 transition-colors font-body text-xs font-bold uppercase tracking-wider focus:outline-none focus-visible:ring-2 focus-visible:ring-flownex-pink"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Re-record</span>
                </button>
                <audio
                  ref={audioPlayerRef}
                  src={audioUrl}
                  className="hidden"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setPlayedSeconds(e.currentTarget.currentTime)}
                  onEnded={() => { setIsPlaying(false); setPlayedSeconds(0); }}
                />
              </div>
            )}
          </div>
          )}

          {problemMode === 'text' && (
          <div className="flex flex-col gap-2">
            <label htmlFor="schedule-problem" className="font-body text-xs font-bold uppercase tracking-wider text-flownex-white/60">
              DESCRIBE YOUR PROBLEM
            </label>
            <textarea 
              id="schedule-problem"
              name="problem"
              value={formData.problem}
              onChange={handleInputChange}
              rows={4}
              required
              className="bg-flownex-white/5 border border-flownex-white/10 p-4 font-body text-lg text-flownex-white focus:outline-none focus:border-flownex-pink transition-colors rounded-xl resize-none placeholder:text-flownex-white/40"
              placeholder="Tell us about the processes that are slowing you down..."
            />
          </div>
          )}
        </section>

        {/* Submit */}
        <div className="pt-8 border-t border-flownex-white/10 flex flex-col-reverse items-stretch gap-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body text-xs text-flownex-white/50 max-w-xs">
            By submitting this form, you agree to our{" "}
            <a href="/privacy" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-flownex-white/80">
              privacy policy
            </a>.
          </p>
          <button
            type="submit"
            disabled={status === 'submitting' || !isSubmitValid}
            className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full bg-white text-black hover:bg-gray-200 transition-all duration-300 font-body text-sm font-bold tracking-wider uppercase disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {status === 'submitting' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>SECURING YOUR MEETING...</span>
              </>
            ) : (
              <>
                <span>REQUEST MEETING</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </>
            )}
          </button>
        </div>
        </div>
        )}
        
        {status === 'error' && errorMsg !== "That time was just taken." && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 font-body text-sm text-center flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{errorMsg || "Something went wrong. Please try again or contact us directly."}</span>
          </div>
        )}
      </form>
    </div>
  );
}
