import type { Metadata } from "next"
import localFont from "next/font/local"

import { ThemeProvider } from "@/components/theme/theme-provider"
import { AnchoredToastProvider, ToastProvider } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import "./globals.css"

const monaSans = localFont({
  src: [
    { path: "./fonts/MonaSans-400-Latin.woff2", weight: "400" },
    { path: "./fonts/MonaSans-500-Latin.woff2", weight: "500" },
    { path: "./fonts/MonaSans-600-Latin.woff2", weight: "600" },
  ],
  variable: "--font-mona-sans",
  style: "normal",
  display: "swap",
})

const geistMono = localFont({
  src: "./fonts/GeistMono-Latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  style: "normal",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL("https://fillrate.blasingame.dev"),
  title: "Fillrate",
  description:
    "An open-source planning workbench for allocating limited inventory, grouping delivery stops, and building truckloads with PyVRP.",
  openGraph: { siteName: "Fillrate", type: "website" },
  twitter: { card: "summary_large_image" },
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${monaSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ToastProvider>
            <AnchoredToastProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </AnchoredToastProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
