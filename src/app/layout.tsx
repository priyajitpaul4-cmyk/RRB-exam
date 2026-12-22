import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import ServiceWorker from "@/components/ServiceWorker";
import InstallPrompt from "@/components/InstallPrompt";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "RailPrep Nexus — RRB Technician Grade III & NTPC CBT-1 Preparation",
    template: "%s | RailPrep Nexus",
  },
  description:
    "Practice real RRB Technician Grade III and RRB NTPC Undergraduate CBT-1 PYQs from official answer keys — mock tests with negative marking, detailed analytics, smart revision and offline PWA.",
  keywords: [
    "RRB Technician Grade III",
    "RRB NTPC CBT-1",
    "railway exam preparation",
    "PYQ questions",
    "mock test",
    "RRB answer key",
    "Technician Grade III practice",
    "NTPC undergraduate quiz",
  ],
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "RailPrep Nexus" },
  openGraph: {
    type: "website",
    siteName: "RailPrep Nexus",
    title: "RailPrep Nexus — RRB Railway Exam Preparation",
    description:
      "Real PYQ question bank, official-pattern mock tests and smart revision for RRB Technician Grade III & NTPC UG CBT-1.",
  },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0d2145" },
    { media: "(prefers-color-scheme: dark)", color: "#081630" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeInit = `
try {
  var t = localStorage.getItem("rn_theme");
  if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) {
    document.documentElement.classList.add("dark");
  }
} catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="flex min-h-screen flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Header />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 focus:outline-none lg:pb-8">
          {children}
        </main>
        <Footer />
        <BottomNav />
        <ServiceWorker />
        <InstallPrompt />
      </body>
    </html>
  );
}
