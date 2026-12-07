import type { Metadata } from "next";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <main className="relative w-full bg-flownex-black text-flownex-white overflow-x-clip min-h-screen flex flex-col">
      <Header />
      <section className="flex flex-1 flex-col items-center justify-center px-6 py-40 text-center">
        <p className="font-body text-xs font-bold uppercase tracking-[0.3em] text-flownex-pink">Error 404</p>
        <h1 className="mt-6 font-logo text-5xl font-extrabold uppercase tracking-[0.08em] sm:text-7xl">
          Lost the flow
        </h1>
        <p className="mt-6 max-w-md font-body text-base leading-relaxed text-flownex-white/70">
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-flownex-white/20 px-8 py-4 font-body text-sm font-bold uppercase tracking-wider text-flownex-white transition-colors duration-300 hover:bg-flownex-white/10"
          >
            Back to home
          </a>
          <a
            href="/schedule"
            className="inline-flex items-center justify-center rounded-full bg-flownex-pink px-8 py-4 font-body text-sm font-bold uppercase tracking-wider text-white transition-colors duration-300 hover:bg-flownex-pink-light"
          >
            Schedule a meeting
          </a>
        </div>
      </section>
    </main>
  );
}
