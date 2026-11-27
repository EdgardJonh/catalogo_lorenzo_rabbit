import localFont from "next/font/local";

// Tipografías guardadas dentro del proyecto (subset latin: incluye á, é, ñ, ¡, ¿).
// Se sirven desde el propio sitio, así el build en Vercel no depende de Google Fonts.
// Roboto, Inter, Geist y Geist Mono son fuentes variables: un solo archivo cubre pesos 100–900.

export const geistSans = localFont({
  src: "./Geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

export const geistMono = localFont({
  src: "./GeistMono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

export const roboto = localFont({
  src: "./Roboto-latin.woff2",
  variable: "--font-roboto",
  weight: "100 900",
  display: "swap",
});

export const inter = localFont({
  src: "./Inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const luckiestGuy = localFont({
  src: "./LuckiestGuy-latin.woff2",
  weight: "400",
  display: "swap",
});
