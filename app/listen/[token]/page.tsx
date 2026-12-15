import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import VoiceNotePlayer from "@/components/VoiceNotePlayer";

// Private player for a lead's voice note, linked as "Listen" in the leads sheet. The token is the Nextcloud public share
// token for /Voice Notes/<leadId>.webm (unguessable). Nextcloud's own share page can't show audio-only .webm files
// (it draws a 0x0 video player), so this page plays the share's file in a normal audio player instead.
// Deliberately not in the sitemap; noindex, and disallowed in robots.txt.
export const metadata: Metadata = {
  title: "Voice note",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const NEXTCLOUD = "https://workspace.flownex-solutions.com";

export default async function ListenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9]{10,64}$/.test(token)) notFound();

  const fileUrl = `${NEXTCLOUD}/public.php/dav/files/${token}/`;

  return (
    <main className="relative w-full bg-flownex-black text-flownex-white overflow-x-clip min-h-screen flex flex-col">
      <Header />
      <section className="flex flex-1 items-center justify-center px-6 py-40">
        <div className="w-full max-w-md">
          <h1 className="font-headline text-flownex-pink text-lg font-bold tracking-widest uppercase border-b border-flownex-white/10 pb-4 mb-8">
            Voice note
          </h1>
          <VoiceNotePlayer src={fileUrl} />
          <a
            href={`${NEXTCLOUD}/s/${token}/download`}
            className="mt-8 inline-flex items-center justify-center rounded-full border border-flownex-white/20 px-6 py-3 font-body text-xs font-bold uppercase tracking-wider text-flownex-white transition-colors duration-300 hover:bg-flownex-white/10"
          >
            Download
          </a>
        </div>
      </section>
    </main>
  );
}
