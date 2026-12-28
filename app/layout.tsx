import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import "./voice-print-fixes.css";
import "./classic-resume.css";
import "./smart-resume.css";
import "./career.css";
import VoiceFieldEnhancer from "./VoiceFieldEnhancer";
import {
  AUTHOR_NAME,
  SITE_DESCRIPTION,
  SITE_EMAIL,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
} from "./site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "Currículo Grátis pelo Celular — Crie e Baixe em PDF | ProntoDoc",
    template: "%s | ProntoDoc",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "criar currículo pelo celular",
    "currículo profissional",
    "currículo primeiro emprego",
    "currículo ATS",
    "simulador de entrevista",
    "entrevista de emprego por voz",
    "modelo de currículo",
  ],
  authors: [{ name: AUTHOR_NAME, url: absoluteUrl("/autor/angelo-antunes") }],
  creator: AUTHOR_NAME,
  publisher: SITE_NAME,
  category: "Emprego e carreira",
  alternates: {
    canonical: "/",
    languages: { "pt-BR": "/" },
    types: { "application/rss+xml": absoluteUrl("/feed.xml") },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: "Currículo Grátis pelo Celular — Crie e Baixe em PDF",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "ProntoDoc — Currículo e entrevista pelo celular",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ProntoDoc — Currículo e entrevista pelo celular",
    description: SITE_DESCRIPTION,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  other:
    process.env.VERCEL_ENV === "production"
      ? {}
      : { "codex-preview": "development" },
  verification: {
    google: [
      "4qn2wjN3WFlEzJ6kWFpFTQb66V-cDMIYHSuZmb7fI60",
      "WMR9Cf62VXVgP476h_vRLPHrPuJMGJA0adWVdzjl4w4",
    ],
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  manifest: "/manifest.webmanifest",
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  email: SITE_EMAIL,
  logo: absoluteUrl("/favicon.svg"),
  founder: { "@id": `${SITE_URL}/#author` },
};

const authorJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": `${SITE_URL}/#author`,
  name: AUTHOR_NAME,
  url: absoluteUrl("/autor/angelo-antunes"),
  email: SITE_EMAIL,
  jobTitle: "Criador do ProntoDoc",
  worksFor: { "@id": `${SITE_URL}/#organization` },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: "pt-BR",
  description: SITE_DESCRIPTION,
  publisher: { "@id": `${SITE_URL}/#organization` },
};

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#software`,
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Currículo e preparação para entrevistas",
  operatingSystem: "Web",
  inLanguage: "pt-BR",
  description: SITE_DESCRIPTION,
  author: { "@id": `${SITE_URL}/#organization` },
  offers: {
    "@type": "AggregateOffer",
    lowPrice: "0",
    highPrice: "29.90",
    priceCurrency: "BRL",
    offerCount: "6",
  },
};

const footerGroups = [
  ["ProntoDoc", [["Como funciona", "/como-funciona"], ["Sobre", "/sobre"], ["Contato", "/contato"], ["Parcerias", "/parcerias"]]],
  ["Conteúdo", [["Guias", "/guias"], ["Currículo", "/guias/curriculo"], ["Entrevista", "/guias/entrevista"], ["Profissões", "/guias/profissoes"]]],
  ["Transparência", [["Privacidade", "/privacidade"], ["Termos de uso", "/termos"], ["Segurança", "/seguranca"], ["Política editorial", "/politica-editorial"]]],
] as const;

// Só exibir perfis oficiais confirmados.
const profiles: Partial<Record<"Facebook" | "Instagram", string>> = {
  Instagram: "https://www.instagram.com/prontodocbrasil/",
  Facebook: "https://www.facebook.com/profile.php?id=61598031486877",
};

function SiteFooter() {
  return (
    <footer className="pd-footer" aria-label="ProntoDoc">
      <div className="pd-footer-grid">
        <div>
          <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true">▤</span>ProntoDoc</Link>
          <p>Currículos claros para oportunidades reais.</p>
          <a style={{ overflowWrap: "anywhere", maxWidth: "100%" }} href={`mailto:${SITE_EMAIL}`}>{SITE_EMAIL}</a>
          <div className="pd-networks">
            {(["Facebook", "Instagram"] as const).map(name => {
              const href = profiles[name];
              if (!href || !href.match(new RegExp("^https://(www[.])?" + name.toLowerCase() + "[.]com/[^/?#]+"))) return null;
              return <a key={name} href={href} aria-label={"ProntoDoc no " + name} rel="me noreferrer">
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  {name === "Facebook" ? <path d="M14 22v-9h3l.5-3H14V8c0-1.5.6-2 2-2h2V2h-3c-3 0-5 2-5 5v3H7v3h3v9z"/> :
                    <g stroke="currentColor" strokeWidth="2" fill="none"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".5"/></g>}
                </svg>
              </a>;
            })}
          </div>
        </div>
        {footerGroups.map(([title, links]) => (
          <nav key={title} aria-label={"Rodapé · " + title}>
            <strong>{title}</strong>
            {links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
          </nav>
        ))}
      </div>
      <div className="pd-credits">
        <span>© 2026 ProntoDoc · <Link href="/autor/angelo-antunes">{AUTHOR_NAME}</Link></span>
        <a href="/feed.xml" type="application/rss+xml">RSS</a>
      </div>
    </footer>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        {[organizationJsonLd, authorJsonLd, websiteJsonLd, softwareJsonLd].map(
          (data, index) => (
            <script
              key={index}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
            />
          ),
        )}
        <VoiceFieldEnhancer />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
