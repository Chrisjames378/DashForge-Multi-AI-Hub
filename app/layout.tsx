import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DashForge | Multi-AI Operations Hub",
  description: "A unified command centre for Gemini AI Studio, xAI Grok, agents and business intelligence."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}