import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { roboto, inter } from "./fonts";

const SITE_URL = "https://catalogo-lorenzo-rabbit.vercel.app";
const TITULO = "Criadero LorenZo Rabbit";
const DESCRIPCION = "Catálogo web de conejos disponibles del Criadero LorenZo Rabbit en Osorno. Mini Lop, Holland Lop y más razas disponibles.";

// El favicon sale de app/icon.png y app/apple-icon.png (convención de Next.js)
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITULO,
  description: DESCRIPCION,
  openGraph: {
    title: TITULO,
    description: DESCRIPCION,
    url: SITE_URL,
    type: "website",
    locale: "es_CL",
    images: ["/logos/logolorenzo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO,
    description: DESCRIPCION,
    images: ["/logos/logolorenzo.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#6d28d9",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${roboto.variable} ${inter.variable} font-sans antialiased`}>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
