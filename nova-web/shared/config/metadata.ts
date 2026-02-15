import type { Metadata } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://koto.run";

export const siteMetadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "Koto — Anonymous Messenger",
    template: "%s | Koto",
  },
  description:
    "Zero-trace encrypted messaging. No phone. No email. No trace. " +
    "End-to-end encryption with Signal Protocol, anonymous identity via BIP-39.",
  openGraph: {
    type: "website",
    siteName: "Koto Messenger",
    title: "Koto — Anonymous Messenger",
    description: "Zero-trace encrypted messaging for everyone.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
};

export const privateMetadata: Metadata = {
  robots: { index: false, follow: false },
};
