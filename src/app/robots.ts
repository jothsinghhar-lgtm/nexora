import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = (process.env.NEXORA_PUBLIC_URL || "https://nexora-ai-app.cloud.run")
    .trim()
    .replace(/\/$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: ["/showcase", "/login", "/register"],
      disallow: ["/api/", "/settings", "/chat", "/builder", "/video", "/knowledge", "/agent"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
