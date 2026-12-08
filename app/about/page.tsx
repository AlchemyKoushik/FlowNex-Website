import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CONTACT_EMAIL, SITE_COUNTRY, SITE_LOCALITY, SITE_NAME, SITE_REGION, SITE_URL } from "@/lib/site";

const LOCATION = `${SITE_LOCALITY}, ${SITE_REGION}, ${SITE_COUNTRY}`;
const DESCRIPTION = `${SITE_NAME} is a business systems and workflow automation company based in ${LOCATION}. We turn scattered information, communication and processes into connected digital systems.`;

export const metadata: Metadata = {
  title: "About",
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/about",
    title: `About | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "FlowNex Solutions: digital systems that flow" }],
  },
};

const SERVICES: { name: string; text: string }[] = [
  {
    name: "Digital ecosystem implementation",
    text: "A structured, central digital workspace where files, communication and everyday operations are organised and connected, including Microsoft 365 and Google Workspace setup.",
  },
  {
    name: "Process and workflow automation",
    text: "Digital workflows that move requests, approvals, notifications, tasks and reports to the right people at the right time, without manual chasing.",
  },
  {
    name: "Sales and customer management",
    text: "CRM systems that keep leads, customers, follow-ups and quotations in one place, with automatic assignment and reminders.",
  },
  {
    name: "Reporting and business intelligence",
    text: "Clear reports and dashboards built from scattered business data, so you can track what matters and decide faster.",
  },
  {
    name: "AI for business",
    text: "Practical AI for finding and understanding information, assisting employees, processing documents and automating routine decisions.",
  },
  {
    name: "Custom business tools",
    text: "Internal portals, trackers, dashboards and calculators built around how your business actually works, when off-the-shelf software does not fit.",
  },
];

const aboutPageData = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  url: `${SITE_URL}/about`,
  name: `About ${SITE_NAME}`,
  description: DESCRIPTION,
  about: { "@id": `${SITE_URL}/#organization` },
  isPartOf: { "@id": `${SITE_URL}/#website` },
};

export default function AboutPage() {
  return (
    <main className="relative w-full bg-flownex-black text-flownex-white overflow-x-clip min-h-screen flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutPageData) }} />
      <Header />
      <div className="h-16 md:h-32" />

      <section className="relative w-full flex-1 border-t border-white/10 bg-flownex-black px-6 py-12 md:px-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="border-l-4 border-flownex-pink py-1 pl-6 sm:pl-8">
            <h1 className="font-logo select-none text-4xl font-extrabold uppercase leading-[1] tracking-[0.08em] text-flownex-white sm:text-6xl">
              About
              <br />
              FlowNex Solutions
            </h1>
          </div>

          <div className="mt-12 space-y-12 font-body text-base leading-relaxed text-flownex-white/80 [&_a]:text-flownex-pink [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-3 [&_p+p]:mt-4 [&_p+ul]:mt-3 [&_ul+p]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
            <section>
              <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                Who we are
              </h2>
              <p>
                {SITE_NAME} is a business systems and workflow automation company based in {LOCATION}. We help
                businesses replace scattered files, manual follow-ups and disconnected tools with structured, automated
                digital systems that flow.
              </p>
              <p>
                We are a small, founder-led team. When you book a call, you speak directly with the founders, and the
                same people design and build your system.
              </p>
            </section>

            <section>
              <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                What we do
              </h2>
              <p>We design, build and run the systems a growing business needs to work without friction:</p>
              <ul>
                {SERVICES.map((s) => (
                  <li key={s.name}>
                    <strong className="font-semibold text-flownex-white">{s.name}.</strong> {s.text}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                Where we work
              </h2>
              <p>
                Our base is {SITE_LOCALITY}, {SITE_REGION}. We meet clients online, so we can work with businesses
                wherever they are.
              </p>
            </section>

            <section>
              <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                Not to be confused with
              </h2>
              <p>
                {SITE_NAME} ({SITE_URL.replace("https://", "")}) is an independent company. We are not related to
                other companies or software products that use the name &quot;Flownex&quot;.
              </p>
            </section>

            <section>
              <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                Talk to us
              </h2>
              <p>
                <a href="/schedule">Book a call with the founders</a> or email us at{" "}
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </p>
            </section>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
