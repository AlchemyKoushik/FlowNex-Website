import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CONTACT_EMAIL, SITE_NAME } from "@/lib/site";

const LAST_UPDATED = "15 December 2026";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${SITE_NAME} collects, uses and protects the information you share with us, including when you book a meeting.`,
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: "/privacy",
    title: `Privacy Policy | ${SITE_NAME}`,
    description: `How ${SITE_NAME} handles your information.`,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "FlowNex Solutions: digital systems that flow" }],
  },
};

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Who we are",
    body: (
      <p>
        {SITE_NAME} (&quot;FlowNex&quot;, &quot;we&quot;, &quot;us&quot;) builds business systems, workflow automation and
        AI tools for companies. This policy explains what information we collect through this website, why we collect
        it, and the choices you have. If you have any questions, email us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    ),
  },
  {
    title: "Information we collect",
    body: (
      <>
        <p>When you book a meeting on our schedule page, we collect:</p>
        <ul>
          <li>your name and email address;</li>
          <li>the date, time and timezone you choose for the call;</li>
          <li>what you tell us about your business or problem, typed or as an optional voice recording.</li>
        </ul>
        <p>
          If you send a voice note, we turn it into text on our own servers after you submit, so our team can read it
          before the call. No outside transcription service is used. If you don&apos;t submit the form, nothing you
          recorded or typed is sent to us.
        </p>
        <p>
          Like most websites, our servers also process technical information such as your IP address and browser
          details. We use it to keep the site running, prevent spam and abuse (for example, by limiting repeated
          requests), and keep the service secure.
        </p>
        <p>
          We use Google Analytics (loaded through Google Tag Manager) to understand how visitors use the website, for
          example which pages are viewed, how long visits last, the type of device and browser, and approximate location
          (country or city). Google Analytics uses cookies and similar technologies to do this. We use these statistics
          only to improve the website. We do not use advertising cookies.
        </p>
      </>
    ),
  },
  {
    title: "How we use your information",
    body: (
      <ul>
        <li>to check our availability and schedule the call you asked for;</li>
        <li>to send you the meeting invite, the video call link and any updates about your booking;</li>
        <li>to prepare for the call and respond to your enquiry;</li>
        <li>to follow up with you about the project you discussed with us;</li>
        <li>to protect the website from spam, misuse and security threats;</li>
        <li>to measure and improve how the website performs (website analytics).</li>
      </ul>
    ),
  },
  {
    title: "Cookies and analytics",
    body: (
      <>
        <p>
          Google Analytics sets cookies that help us count visits and understand how people find and use the website.
          The information is collected and processed by Google LLC, which may process it outside your country. You can
          learn how Google uses this data at{" "}
          <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
            policies.google.com/technologies/partner-sites
          </a>
          .
        </p>
        <p>
          You can block or delete cookies in your browser settings, or opt out of Google Analytics with Google&apos;s{" "}
          <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">
            browser add-on
          </a>
          . The website keeps working if you do.
        </p>
      </>
    ),
  },
  {
    title: "Where your information is stored and who processes it",
    body: (
      <>
        <p>
          Booking details and voice recordings are stored on our own servers. Calendar events, video calls and voice
          recordings are kept on our self-hosted workspace, and booking emails are sent from our company mailbox. We also
          keep a record of each booking (your name, email, chosen time, what you told us or its transcript, and a private
          link to your voice note) in a Google Sheets spreadsheet that only our team can access.
        </p>
        <p>
          These systems run on servers and email services provided by Hostinger, who process data on our behalf under
          their own security and confidentiality commitments. The booking spreadsheet is stored by Google LLC, which may
          process it outside your country. Website analytics are also processed by Google (see
          &quot;Cookies and analytics&quot; above). If you contact us through WhatsApp, WhatsApp&apos;s own privacy policy
          also applies to those messages.
        </p>
        <p>We do not sell your personal information, and we do not share it with advertisers.</p>
      </>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <p>
        We keep your information for as long as we need it to respond to your enquiry and, if we work together, for the
        duration of our business relationship. After that we delete it, unless we have to keep certain records for legal
        or accounting reasons. You can ask us to delete your information at any time.
      </p>
    ),
  },
  {
    title: "Your choices and rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <ul>
          <li>tell you what information we hold about you;</li>
          <li>correct information that is inaccurate or incomplete;</li>
          <li>delete your information;</li>
          <li>stop contacting you.</li>
        </ul>
        <p>
          Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we will respond within a reasonable time. We
          handle personal data in line with applicable data protection laws, including India&apos;s Digital Personal
          Data Protection Act, 2023, and, for visitors from the EU or UK, the GDPR.
        </p>
      </>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        We use encrypted connections (HTTPS) for this website and limit access to your information to the people at
        FlowNex who need it to work with you. No system is perfectly secure, but we take reasonable steps to protect
        your information against loss, misuse and unauthorised access.
      </p>
    ),
  },
  {
    title: "Children",
    body: <p>Our services are meant for businesses. We do not knowingly collect information from children.</p>,
  },
  {
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy from time to time. When we do, we will change the &quot;last updated&quot; date at the
        top of this page.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <main className="relative w-full bg-flownex-black text-flownex-white overflow-x-clip min-h-screen flex flex-col">
      <Header />
      <div className="h-16 md:h-32" />

      <section className="relative w-full flex-1 border-t border-white/10 bg-flownex-black px-6 py-12 md:px-16 md:py-24">
        <div className="mx-auto max-w-3xl">
          <div className="border-l-4 border-flownex-pink py-1 pl-6 sm:pl-8">
            <h1 className="font-logo select-none text-4xl font-extrabold uppercase leading-[1] tracking-[0.08em] text-flownex-white sm:text-6xl">
              Privacy
              <br />
              Policy
            </h1>
          </div>
          <p className="mt-6 font-body text-sm text-flownex-white/50">Last updated: {LAST_UPDATED}</p>

          <div className="mt-12 space-y-12 font-body text-base leading-relaxed text-flownex-white/80 [&_a]:text-flownex-pink [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-2 [&_p+p]:mt-4 [&_p+ul]:mt-3 [&_ul+p]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
            {SECTIONS.map((s) => (
              <section key={s.title}>
                <h2 className="mb-4 font-headline text-lg font-bold uppercase tracking-widest text-flownex-pink">
                  {s.title}
                </h2>
                {s.body}
              </section>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
