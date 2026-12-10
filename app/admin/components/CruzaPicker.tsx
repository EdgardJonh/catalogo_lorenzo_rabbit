"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Conejo, Cruza } from "../../../lib/supabase";
import { ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Nombre del conejo, o su ID si no tiene nombre */
const nombreDe = (id: string, conejosMap: Map<string, Conejo>) => conejosMap.get(id)?.nombre || id;

/** "DD-MM-YYYY" o "YYYY-MM-DD" → número ordenable (YYYYMMDD) */
const claveFecha = (f: string) => {
  const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(f);
  if (dmy) return Number(dmy[3] + dmy[2] + dmy[1]);
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f);
  return ymd ? Number(ymd[1] + ymd[2] + ymd[3]) : 0;
};

/** Quita tildes y pasa a minúsculas, para buscar "nina" y encontrar "Niña" */
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const ESTADO: Record<string, { label: string; cls: string }> = {
  programada: { label: "Programada", cls: "bg-slate-100 text-slate-700" },
  en_proceso: { label: "En proceso", cls: "bg-blue-100 text-blue-700" },
  completada: { label: "Completada", cls: "bg-emerald-100 text-emerald-700" },
  cancelada:  { label: "Cancelada",  cls: "bg-red-100 text-red-700" },
};

interface CruzaPickerProps {
  cruzas: Cruza[];
  conejosMap: Map<string, Conejo>;
  value: string;
  onChange: (idCruza: string) => void;
  /** Cruzas que se muestran por defecto (filtro "Pendientes"). El resto aparece con "Todas". */
  esPendiente: (c: Cruza) => boolean;
  /** Texto del filtro por defecto, ej. "Sin gestación" */
  etiquetaPendientes: string;
  /**
   * "desplegable" (por defecto): campo que se abre con el buscador.
   * "lista": buscador y tarjetas siempre visibles, sin campo cerrado.
   */
  modo?: "desplegable" | "lista";
}

/**
 * Selector de cruza con buscador: pensado para cientos de cruzas.
 * - Busca por nombre/ID del padre o la madre, ID de la cruza o fecha.
 * - Ordena de la más reciente a la más antigua.
 * - Por defecto muestra solo las pendientes; "Todas" muestra el resto.
 * - Teclado: ↑ ↓ para moverse, Enter para elegir, Esc para cerrar.
 */
export default function CruzaPicker({ cruzas, conejosMap, value, onChange, esPendiente, etiquetaPendientes, modo = "desplegable" }: CruzaPickerProps) {
  const enLista = modo === "lista";
  const [abierto, setAbierto] = useState(false);
  const mostrarPanel = enLista || abierto;
  const [busqueda, setBusqueda] = useState("");
  const [soloPendientes, setSoloPendientes] = useState(true);
  const [activo, setActivo] = useState(0);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const buscadorRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  // Solo desplazar la lista cuando el usuario navega con el teclado (evita mover la página al cargar)
  const porTeclado = useRef(false);

  const seleccionada = cruzas.find((c) => c.id === value) ?? null;

  const textoBusqueda = (c: Cruza) => {
    const padre = conejosMap.get(c.idPadre);
    const madre = conejosMap.get(c.idMadre);
    return normalizar([c.id, c.fechaCruza, c.idPadre, c.idMadre, padre?.nombre, madre?.nombre, padre?.raza, madre?.raza].filter(Boolean).join(" "));
  };

  const ordenadas = useMemo(
    () => [...cruzas].sort((a, b) => claveFecha(b.fechaCruza) - claveFecha(a.fechaCruza)),
    [cruzas]
  );
  const totalPendientes = useMemo(() => ordenadas.filter(esPendiente).length, [ordenadas, esPendiente]);

  const visibles = useMemo(() => {
    const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
    return ordenadas.filter((c) => {
      if (soloPendientes && !esPendiente(c)) return false;
      if (palabras.length === 0) return true;
      const t = textoBusqueda(c);
      return palabras.every((p) => t.includes(p));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordenadas, busqueda, soloPendientes, esPendiente, conejosMap]);

  // Al abrir: enfocar el buscador
  useEffect(() => {
    if (abierto && !enLista) { setActivo(0); buscadorRef.current?.focus(); }
  }, [abierto, enLista]);

  useEffect(() => { setActivo(0); }, [busqueda, soloPendientes]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    if (!abierto || enLista) return;
    const onDown = (e: MouseEvent) => {
      if (!contenedorRef.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [abierto, enLista]);

  // Mantener visible la opción activa al moverse con el teclado
  useEffect(() => {
    if (!porTeclado.current) return;
    porTeclado.current = false;
    listaRef.current?.querySelector<HTMLElement>(`[data-index="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const elegir = (c: Cruza) => {
    onChange(c.id);
    if (!enLista) { setAbierto(false); setBusqueda(""); }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") porTeclado.current = true;
    if (e.key === "ArrowDown") { e.preventDefault(); setActivo((i) => Math.min(i + 1, visibles.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActivo((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (visibles[activo]) elegir(visibles[activo]); }
    else if (e.key === "Escape") { e.preventDefault(); if (enLista) setBusqueda(""); else setAbierto(false); }
  };

  /** Foto redonda de la madre (o un ♀ si no tiene foto) */
  const FotoMadre = ({ c }: { c: Cruza }) => {
    const madre = conejosMap.get(c.idMadre);
    return (
      <span className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden border border-border bg-rose-50 text-rose-400",
        enLista ? "h-12 w-12 rounded-xl text-base" : "h-8 w-8 rounded-full text-xs"
      )}>
        {madre?.fotoPrincipal ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={madre.fotoPrincipal} alt={`Madre: ${madre.nombre || madre.id}`} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          "♀"
        )}
      </span>
    );
  };

  const Resumen = ({ c }: { c: Cruza }) => (
    <span className="flex min-w-0 flex-col text-left leading-tight">
      <span className="truncate font-medium text-foreground">
        ♀ {nombreDe(c.idMadre, conejosMap)} <span className="text-muted-foreground">×</span> ♂ {nombreDe(c.idPadre, conejosMap)}
      </span>
      <span className="truncate text-xs text-muted-foreground">Cruza {c.id} · {c.fechaCruza}</span>
    </span>
  );

  return (
    <div ref={contenedorRef} className="relative">
      {/* Campo cerrado (solo en modo desplegable) */}
      {!enLista && (
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        className={cn(
          "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm outline-none transition-colors",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          abierto && "border-ring ring-3 ring-ring/50"
        )}
      >
        {seleccionada ? (
          <span className="flex min-w-0 items-center gap-2.5">
            <FotoMadre c={seleccionada} />
            <Resumen c={seleccionada} />
          </span>
        ) : (
          <span className="text-muted-foreground">Busca y selecciona una cruza</span>
        )}
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", abierto && "rotate-180")} />
      </button>
      )}

      {/* Panel con buscador: va en el flujo (no flotante) porque la Card del formulario
          tiene overflow-hidden y recortaría un panel absoluto */}
      {mostrarPanel && (
        <div className={cn("text-sm text-popover-foreground", !enLista && "mt-1 rounded-lg border border-border bg-popover shadow-lg")}>
          <div className={cn("space-y-2", enLista ? "pb-3" : "border-b border-border p-2")}>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={buscadorRef}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Nombre de la madre o padre, ID o fecha…"
                role="combobox"
                aria-expanded={mostrarPanel}
                aria-controls="cruza-picker-lista"
                aria-activedescendant={visibles[activo] ? `cruza-op-${visibles[activo].id}` : undefined}
                className={cn(
                  "w-full border border-input bg-background pl-8 pr-8 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:border-ring",
                  enLista ? "h-10 rounded-xl focus-visible:ring-3 focus-visible:ring-violet-200" : "h-9 rounded-md"
                )}
              />
              {busqueda && (
                <button type="button" onClick={() => { setBusqueda(""); buscadorRef.current?.focus(); }} title="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1">
                {[
                  { v: true, label: `${etiquetaPendientes} (${totalPendientes})` },
                  { v: false, label: `Todas (${cruzas.length})` },
                ].map(({ v, label }) => (
                  <button key={String(v)} type="button" onClick={() => setSoloPendientes(v)}
                    className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                      soloPendientes === v
                        ? (enLista ? "border-violet-500 bg-violet-500 text-white" : "border-primary bg-primary text-primary-foreground") : "border-border text-muted-foreground hover:text-foreground")}>
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{visibles.length} resultado{visibles.length === 1 ? "" : "s"}</span>
            </div>
          </div>

          <ul ref={listaRef} id="cruza-picker-lista" role="listbox" className={cn("overflow-y-auto", enLista ? "max-h-[22rem] space-y-1.5 pr-1" : "max-h-72 p-1")}>
            {visibles.length === 0 ? (
              <li className="px-3 py-6 text-center text-muted-foreground">
                {cruzas.length === 0 ? "No hay cruzas registradas" : "Ninguna cruza coincide"}
                {soloPendientes && cruzas.length > 0 && (
                  <button type="button" onClick={() => setSoloPendientes(false)} className="mt-1 block w-full text-xs text-primary hover:underline">
                    Buscar en todas las cruzas
                  </button>
                )}
              </li>
            ) : visibles.map((c, i) => {
              const e = ESTADO[c.estado] ?? ESTADO.programada;
              return (
                <li
                  key={c.id}
                  id={`cruza-op-${c.id}`}
                  data-index={i}
                  role="option"
                  aria-selected={c.id === value}
                  onMouseEnter={() => setActivo(i)}
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => elegir(c)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 transition-colors",
                    enLista
                      ? cn("rounded-2xl p-2", c.id === value ? "bg-violet-100 ring-1 ring-violet-300" : i === activo ? "bg-muted/70" : "")
                      : cn("rounded-md px-2.5 py-2", i === activo && "bg-accent", c.id === value && "ring-1 ring-primary/40")
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <FotoMadre c={c} />
                    <Resumen c={c} />
                  </span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", e.cls)}>{e.label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
