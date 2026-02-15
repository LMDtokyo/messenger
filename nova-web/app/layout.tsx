import type { ReactNode } from "react";
import { Inter, JetBrains_Mono } from "next/font/google";
import { siteMetadata } from "@shared/config/metadata";
import { PrivacyProvider } from "@shared/providers/privacy-provider";
import { ThemeProvider } from "@shared/providers/theme-provider";
import { themeInitScript } from "@shared/lib/theme-init-script";
import { SwRegister } from "@shared/providers/sw-register";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata = siteMetadata;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className={`${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#050505" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans bg-nova-black text-text-primary min-h-screen">
        <ThemeProvider>
          <PrivacyProvider>{children}</PrivacyProvider>
        </ThemeProvider>
        <SwRegister />
      </body>
    </html>
  );
}
