import React from 'react';
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScheduleForm from "@/components/ScheduleForm";

export const metadata: Metadata = {
  title: "Schedule a Meeting",
  description:
    "Pick a time that works for you and book a call with the FlowNex founders. See availability instantly and get your meeting invite by email.",
  alternates: { canonical: "/schedule" },
  // Page-level openGraph/twitter replace the root ones (no deep merge), so repeat the shared fields.
  openGraph: {
    type: "website",
    siteName: "FlowNex Solutions",
    locale: "en_US",
    url: "/schedule",
    title: "Schedule a Meeting | FlowNex Solutions",
    description: "Book a call with the FlowNex founders and get your meeting invite instantly.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "FlowNex Solutions: digital systems that flow" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Schedule a Meeting | FlowNex Solutions",
    description: "Book a call with the FlowNex founders and get your meeting invite instantly.",
    images: ["/twitter-image"],
  },
};

export default function SchedulePage() {
  return (
    <main className="relative w-full bg-flownex-black text-flownex-white overflow-x-clip min-h-screen flex flex-col">
      <Header />
      
      {/* Spacer for fixed header (from xl up the first screen is vertically centred instead) */}
      <div className="h-16 md:h-32 xl:hidden"></div>

      <section className="relative w-full flex-1 bg-flownex-black px-6 py-12 text-flownex-white md:px-16 md:py-36 xl:py-0">
        <div className="mx-auto grid max-w-[1500px] grid-cols-1 items-start gap-12 xl:grid-cols-12 xl:gap-16 relative">
          <aside className="self-start xl:sticky xl:top-0 xl:flex xl:h-svh xl:items-center xl:col-span-5 z-10">
            <div className="space-y-8">
              <div className="border-l-4 border-flownex-pink py-1 pl-6 sm:pl-8">
                <h1 className="font-logo select-none text-5xl font-extrabold uppercase leading-[1] tracking-[0.08em] text-flownex-white sm:text-7xl lg:text-8xl xl:text-[clamp(4.5rem,6vw,6rem)]">
                  SCHEDULE<br />
                  YOUR<br />
                  MEETING
                </h1>
              </div>

              <p className="max-w-md pt-2 font-body text-base font-normal leading-relaxed text-flownex-white/80">
                Let&apos;s discuss how we can build, work, and flow better.
              </p>
            </div>
          </aside>

          <div className="min-w-0 xl:col-span-7 pt-[10vh] xl:pt-0 pb-[10vh] xl:pb-[20vh]">
            <ScheduleForm />
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
