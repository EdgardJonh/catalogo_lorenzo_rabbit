"use client";
import { useMemo, useState } from "react";
import { Conejo } from "../../../lib/supabase";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

interface ConejoPickerProps {
  conejos: Conejo[];
  value: string;
  onChange: (id: string) => void;
  /** "madre" o "padre": define colores y símbolo */
  rol: "madre" | "padre";
  /** ID a mostrar deshabilitado (ej. el conejo ya elegido en el otro rol) */
  deshabilitado?: string;
}

const ESTILO = {
  madre: { simbolo: "♀", seleccion: "bg-rose-50 ring-1 ring-rose-300", foto: "bg-rose-50 text-rose-400" },
  padre: { simbolo: "♂", seleccion: "bg-sky-50 ring-1 ring-sky-300", foto: "bg-sky-50 text-sky-400" },
};

/** Lista de tarjetas con foto para elegir un conejo, con buscador por nombre, ID o raza */
export default function ConejoPicker({ conejos, value, onChange, rol, deshabilitado }: ConejoPickerProps) {
  const [busqueda, setBusqueda] = useState("");
  const e = ESTILO[rol];

  const visibles = useMemo(() => {
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return [...conejos]
      .sort((a, b) => (a.nombre || a.id).localeCompare(b.nombre || b.id, "es"))
      .filter((c) => {
        if (palabras.length === 0) return true;
        const t = normalizar([c.id, c.nombre, c.raza].filter(Boolean).join(" "));
        return palabras.every((p) => t.includes(p));
      });
  }, [conejos, busqueda]);

  return (
    <div className="text-sm">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={busqueda}
          onChange={(ev) => setBusqueda(ev.target.value)}
          onKeyDown={(ev) => { if (ev.key === "Escape") setBusqueda(""); }}
          placeholder={`Buscar ${rol} por nombre, ID o raza…`}
          className="h-10 w-full rounded-xl border border-input bg-background pl-9 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-violet-400 focus-visible:ring-3 focus-visible:ring-violet-200"
        />
        {busqueda && (
          <button type="button" onClick={() => setBusqueda("")} title="Limpiar búsqueda"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <ul role="listbox" aria-label={`Elegir ${rol}`} className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {visibles.length === 0 ? (
          <li className="px-3 py-6 text-center text-muted-foreground">
            {conejos.length === 0
              ? `No hay ${rol === "madre" ? "hembras" : "machos"} disponibles (categoría reproductor o ${rol})`
              : "Ningún conejo coincide"}
          </li>
        ) : visibles.map((c) => {
          const sel = c.id === value;
          const bloqueado = c.id === deshabilitado;
          return (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={sel}
                disabled={bloqueado}
                onClick={() => onChange(c.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  sel ? e.seleccion : "hover:bg-muted/60"
                )}
              >
                <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border text-base", e.foto)}>
                  {c.fotoPrincipal ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.fotoPrincipal} alt={c.nombre || c.id} loading="lazy" className="h-full w-full object-cover" />
                  ) : e.simbolo}
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate font-medium text-foreground">
                    {e.simbolo} {c.nombre || <span className="italic font-normal text-muted-foreground">Sin nombre</span>}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{c.id} · {c.raza} · {c.categoria}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
