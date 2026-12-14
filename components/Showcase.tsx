"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { deferSetup } from "@/lib/deferSetup";
import { DigitalEcosystemAnimation } from "./showcase/DigitalEcosystemAnimation";
import { WorkflowAutomationAnimation } from "./showcase/WorkflowAutomationAnimation";
import { SmarterSalesAnimation } from "./showcase/SmarterSalesAnimation";
import { ReportingBIAnimation } from "./showcase/ReportingBIAnimation";

// Cards 01-04 use the animations from GSAPBoxes-for-FN; 05-06 keep their old visual until their animations are made.
const PANELS = [
  {
    num: "01",
    title: "Digital Ecosystem Implementation",
    summary: "Bring essential digital tools into one connected workspace.",
    animation: <DigitalEcosystemAnimation autoplay loop />,
  },
  {
    num: "02",
    title: "Process & Workflow Automation",
    summary: "One tap runs approvals, alerts, reports, and infinity engines.",
    animation: <WorkflowAutomationAnimation autoplay />,
  },
  {
    num: "03",
    title: "Smarter Sales & Customer Management",
    summary: "Territory sales map, lead catcher, follow-up tracker, and enquiry won.",
    animation: <SmarterSalesAnimation autoplay loop />,
  },
  {
    num: "04",
    title: "Reporting & Business Intelligence",
    summary: "Dashboard, data tables, and one connected command centre for the business.",
    animation: <ReportingBIAnimation autoplay loop />,
  },
  {
    num: "05",
    title: "AI for Business",
    summary: "Empower staff with custom AI assistants capable of indexing internal knowledge, drafting responses, and extracting data.",
    visual: "ai",
  },
  {
    num: "06",
    title: "Custom Business Tools",
    summary: "Bespoke internal calculators, inventory trackers, client portals, and approval dashboards built for unique needs.",
    visual: "custom",
  },
];

export default function Showcase() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => deferSetup(() => {
    gsap.registerPlugin(ScrollTrigger);

    const track = trackRef.current;
    if (!track) return;

    const mm = gsap.matchMedia();

    // Phones: one centred card at a time, snapping card by card.
    mm.add("(max-width: 639px)", () => {
      const cards = track.children;
      const count = cards.length;
      const step = () => (cards[1] as HTMLElement).offsetLeft - (cards[0] as HTMLElement).offsetLeft;

      gsap.to(track, {
        x: () => -step() * (count - 1),
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          pin: true,
          scrub: 0.5,
          start: "top top",
          end: () => `+=${step() * (count - 1)}`,
          snap: { snapTo: 1 / (count - 1), duration: { min: 0.2, max: 0.5 }, ease: "power1.inOut" },
          invalidateOnRefresh: true,
        },
      });
    });

    // Tablet and desktop: continuous horizontal scrub (original behaviour).
    mm.add("(min-width: 640px)", () => {
      const getScrollAmount = () => -(track.scrollWidth - window.innerWidth + 120);

      gsap.to(track, {
        x: getScrollAmount,
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          pin: true,
          scrub: 0.8,
          start: "top top",
          end: () => `+=${track.scrollWidth}`,
          invalidateOnRefresh: true,
        },
      });
    });

    return () => mm.revert();
  }), []);

  return (
    <section
      id="showcase-section"
      ref={sectionRef}
      className="relative w-full bg-transparent overflow-hidden pt-20 pb-10 md:py-12 min-h-svh md:min-h-screen flex flex-col justify-center"
    >
      {/* Static Section Header */}
      <div className="w-full px-6 md:px-16 max-w-[1550px] mx-auto mb-8 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b border-white/10 pb-6 md:pb-12 gap-4 md:gap-8">
          <div>
            <h2 className="font-headline text-4xl sm:text-6xl lg:text-7xl uppercase font-bold text-flownex-white mt-1 leading-[0.9]">
              WHAT WE BUILD
            </h2>
          </div>
          <p className="font-body text-sm md:text-base text-flownex-white/70 font-light max-w-md text-left md:text-right">
            The tools are only the pieces. We connect them into systems that make everyday work simpler.
          </p>
        </div>
      </div>

      {/* Horizontal Scroll Track */}
      <div
        ref={trackRef}
        className="flex items-start gap-4 sm:gap-12 px-[7.5vw] sm:px-6 md:px-16 w-max py-4"
      >
        {PANELS.map((panel) => (
          <div
            key={panel.num}
            className="flex flex-col gap-5 relative group w-[85vw] sm:w-[540px] lg:w-[620px] shrink-0"
          >
            <div className="w-full aspect-[4/3] sm:aspect-[16/11] rounded-2xl bg-[#150b13] border border-white/10 group-hover:border-[#E85D75]/40 transition-colors duration-500 relative overflow-hidden shrink-0 shadow-2xl">
              {panel.animation ? (
                <div className="absolute inset-0">{panel.animation}</div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center p-8">
                  <div className="h-[220px] w-full rounded-2xl bg-flownex-darker/80 border border-white/5 p-4 flex items-center justify-center relative overflow-hidden">
                    <ShowcaseVisual type={panel.visual!} />
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-col mt-1 px-1">
              <h3 className="text-[17px] font-medium text-[#f3f3f3] mb-0.5 tracking-tight">
                {panel.title}
              </h3>
              <p className="text-[14px] text-white/50 tracking-wide font-light">
                {panel.summary}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

{/* Showcase Visual System Snapshots */}
function ShowcaseVisual({ type }: { type: string }) {
  if (type === "ai") {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2">
        <div className="w-16 h-16 rounded-full border border-flownex-pink/50 flex items-center justify-center font-body text-xs text-flownex-pink font-bold animate-pulse">
          AI
        </div>
        <span className="font-body text-xs font-bold text-flownex-white/60">KNOWLEDGE RETRIEVAL</span>
      </div>
    );
  }

  // Custom Tools
  return (
    <div className="w-full h-full flex flex-col justify-center gap-2">
      <div className="h-6 w-3/4 rounded bg-white/10" />
      <div className="h-12 w-full rounded-xl bg-flownex-burgundy/80 border border-flownex-pink/40 p-3 font-body text-xs font-bold text-flownex-pink">
        CUSTOM CALCULATOR PORTAL
      </div>
      <div className="h-6 w-1/2 rounded bg-white/10" />
    </div>
  );
}
