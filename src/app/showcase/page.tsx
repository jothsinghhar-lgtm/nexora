import type { Metadata } from "next";
import { ShowcaseClient } from "./ShowcaseClient";

export const metadata: Metadata = {
  title: "NEXORA — Building the Next Generation of AI Technology",
  description:
    "Official showcase website for NEXORA: exploring artificial intelligence, AI-powered applications, software development, and upcoming concepts.",
  openGraph: {
    title: "NEXORA — Building the Next Generation of AI Technology",
    description:
      "Explore NEXORA AI, upcoming Cloud Gaming research concepts, verified technology stack, and collaboration enquiries.",
    type: "website",
    siteName: "NEXORA",
  },
};

export default function ShowcasePage() {
  return <ShowcaseClient />;
}
