"use client";
import { useState } from "react";
import Image, { type ImageProps } from "next/image";
import { sinOptimizar } from "./catalogo";

/**
 * next/image con respaldo: si la versión optimizada falla (p. ej. un corte de red
 * al descargarla desde Supabase), se carga la foto original.
 */
export default function Foto({ src, onError, ...props }: Omit<ImageProps, "src" | "unoptimized"> & { src: string }) {
  const [fallo, setFallo] = useState(false);
  return (
    <Image
      {...props}
      src={src}
      unoptimized={fallo || sinOptimizar(src)}
      onError={e => {
        if (!fallo) setFallo(true);
        onError?.(e);
      }}
    />
  );
}
