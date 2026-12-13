"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { FaTimes, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { sinOptimizar } from "./catalogo";

interface ConejoModalProps {
  fotos: string[];
  onClose: () => void;
  /** Título de la ventana (nombre o código del conejito) */
  id: string;
  /** Panel de información a la derecha (en celular, debajo de la foto) */
  children?: ReactNode;
}

const TAMANOS_FOTO = "(max-width: 768px) 100vw, 60vw";

export default function ConejoModal({ fotos, onClose, id, children }: ConejoModalProps) {
  const lista = fotos.filter(Boolean);
  const [index, setIndex] = useState(0);
  const [cargadas, setCargadas] = useState<Record<number, boolean>>({});
  const inicioToque = useRef<number | null>(null);
  const miniaturas = useRef<HTMLDivElement>(null);
  const total = lista.length;

  const prev = useCallback(() => setIndex(i => (i === 0 ? total - 1 : i - 1)), [total]);
  const next = useCallback(() => setIndex(i => (i === total - 1 ? 0 : i + 1)), [total]);

  // Teclado y bloqueo del scroll de la página mientras está abierto
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, prev, next]);

  // Mantener visible la miniatura activa
  useEffect(() => {
    miniaturas.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  // Deslizar con el dedo para cambiar de foto
  const onTouchStart = (e: React.TouchEvent) => { inicioToque.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (inicioToque.current === null) return;
    const dx = e.changedTouches[0].clientX - inicioToque.current;
    inicioToque.current = null;
    if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
  };

  // Se montan la foto actual y sus vecinas para que al avanzar ya estén descargadas
  const vecinas = total > 1 ? new Set([index, (index + 1) % total, (index - 1 + total) % total]) : new Set([index]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Fotos de ${id}`}
    >
      <div
        className={`relative flex h-full w-full max-w-6xl flex-col overflow-hidden shadow-2xl sm:h-auto sm:max-h-[90vh] sm:rounded-[2rem] md:flex-row ${children ? "bg-white" : "justify-center bg-neutral-950"}`}
        onClick={e => e.stopPropagation()}
      >
        {/* Cerrar */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
          aria-label="Cerrar"
        >
          <FaTimes />
        </button>

        {/* ── Fotos ── */}
        <div className={`flex min-h-0 flex-col bg-neutral-950 ${children ? "md:w-[62%]" : "w-full"}`}>
          <div
            className="relative aspect-[4/5] w-full select-none sm:aspect-square md:aspect-auto md:min-h-[min(70vh,640px)] md:flex-1"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {lista.map((foto, i) =>
              vecinas.has(i) ? (
                <Image
                  key={foto + i}
                  src={foto}
                  alt={`Foto ${i + 1} de ${id}`}
                  fill
                  sizes={TAMANOS_FOTO}
                  quality={80}
                  priority={i === 0}
                  unoptimized={sinOptimizar(foto)}
                  onLoad={() => setCargadas(c => ({ ...c, [i]: true }))}
                  className={`object-contain transition-opacity duration-300 ${i === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
                />
              ) : null,
            )}
            {!children && (
              <span className="absolute left-3 top-3 z-10 max-w-[70%] truncate rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur-sm">
                {id}
              </span>
            )}
            {!cargadas[index] && (
              // Mientras baja la foto grande, se ve la miniatura (muy liviana) desenfocada
              <Image
                src={lista[index]} alt="" fill sizes="64px" quality={60} aria-hidden
                unoptimized={sinOptimizar(lista[index])}
                className="scale-105 object-contain blur-md"
              />
            )}
            {!cargadas[index] && (
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden>
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
              </div>
            )}

            {total > 1 && (
              <>
                <button
                  type="button" onClick={prev} aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-lg transition-transform hover:scale-105"
                >
                  <FaChevronLeft />
                </button>
                <button
                  type="button" onClick={next} aria-label="Foto siguiente"
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-lg transition-transform hover:scale-105"
                >
                  <FaChevronRight />
                </button>
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {index + 1} / {total}
                </span>
              </>
            )}
          </div>

          {total > 1 && (
            <div ref={miniaturas} className="flex shrink-0 gap-2 overflow-x-auto bg-neutral-900 p-3">
              {lista.map((foto, i) => (
                <button
                  key={foto + i}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Ver foto ${i + 1}`}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl transition-all ${
                    i === index ? "ring-2 ring-violet-400 ring-offset-2 ring-offset-neutral-900" : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <Image src={foto} alt="" fill sizes="64px" quality={60} className="object-cover" unoptimized={sinOptimizar(foto)} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Información ── */}
        {children && <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">{children}</div>}
      </div>
    </div>
  );
}
