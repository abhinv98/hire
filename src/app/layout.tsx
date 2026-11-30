import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Hanken_Grotesk, Montserrat } from "next/font/google";
import "@/styles/tokens.css";
import "@/styles/components.css";
import "@/styles/site.css";
import "@/styles/story.css";
import "@/styles/app.css";

// Headings and text: Anek, with its width axis so headings can be condensed, and Devanagari for Hindi and Marathi.
const anek = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--font-anek", display: "swap" });
// Buttons and fields.
const hanken = Hanken_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-hanken", display: "swap" });
// The logo only.
const montserrat = Montserrat({ subsets: ["latin"], weight: ["500"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  title: "hire: say hi, hire local help",
  description: "Say what needs doing. hire rings five workers near you at once and tells you who is free and what they will charge.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfaf6" }, { media: "(prefers-color-scheme: dark)", color: "#0e0e0c" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anek.variable} ${hanken.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
