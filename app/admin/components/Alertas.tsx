"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Conejo, Cruza, Gestacion, Parto } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Bell, Check, Home, Baby, BellOff } from "lucide-react";
import { Alerta, calcularAlertas, calcularPrenezes, hoyISO } from "./crianza";

const CLAVE = "lorenzo-admin-alertas-vistas";

/** Alertas de crianza pendientes, recordando en este navegador las que ya se marcaron como hechas */
export function useAlertas(conejos: Conejo[], cruzas: Cruza[], gestaciones: Gestacion[], partos: Parto[]) {
  const [vistas, setVistas] = useState<string[]>([]);

  useEffect(() => {
    try { setVistas(JSON.parse(localStorage.getItem(CLAVE) || "[]")); } catch { /* sin datos */ }
  }, []);

  const hoy = hoyISO();
  const todas = useMemo(
    () => calcularAlertas(calcularPrenezes(conejos, cruzas, gestaciones, partos, hoy), hoy),
    [conejos, cruzas, gestaciones, partos, hoy],
  );
  const pendientes = useMemo(() => todas.filter(a => !vistas.includes(a.id)), [todas, vistas]);

  const marcarHecha = useCallback((id: string) => {
    setVistas(prev => {
      // Solo se guardan las que siguen vigentes, para que la lista no crezca sin límite
      const vigentes = new Set(todas.map(a => a.id));
      const next = [...prev.filter(v => vigentes.has(v)), id];
      localStorage.setItem(CLAVE, JSON.stringify(next));
      return next;
    });
  }, [todas]);

  return { pendientes, total: todas.length, marcarHecha };
}

function IconoAlerta({ alerta }: { alerta: Alerta }) {
  return (
    <span className={cn(
      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
      alerta.tipo === "parto" ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-700",
    )}>
      {alerta.tipo === "parto" ? <Baby className="h-4.5 w-4.5" /> : <Home className="h-4.5 w-4.5" />}
    </span>
  );
}

function FilaAlerta({ alerta, onHecha, compacta }: { alerta: Alerta; onHecha: (id: string) => void; compacta?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl border bg-card", compacta ? "p-2.5" : "p-3")}>
      {alerta.madre?.fotoPrincipal ? (
        <img src={alerta.madre.fotoPrincipal} alt={alerta.madre.nombre || alerta.madre.id} className="h-9 w-9 shrink-0 rounded-xl object-cover" loading="lazy" />
      ) : (
        <IconoAlerta alerta={alerta} />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-semibold leading-snug", alerta.urgente && "text-red-600 dark:text-red-400")}>
          {alerta.tipo === "parto" ? "🐣 " : "🏠 "}{alerta.mensaje}
        </p>
        <p className="truncate text-xs text-muted-foreground">{alerta.detalle}</p>
      </div>
      <button
        type="button" onClick={() => onHecha(alerta.id)}
        title={alerta.tipo === "nidal" ? "Marcar nidal como colocado" : "Ocultar por hoy"}
        className="flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700"
      >
        <Check className="h-3.5 w-3.5" />
        {!compacta && (alerta.tipo === "nidal" ? "Colocado" : "Visto")}
      </button>
    </div>
  );
}

/** Campana de la barra superior con el contador y la lista desplegable */
export function CampanaAlertas({ alertas, onHecha }: { alertas: Alerta[]; onHecha: (id: string) => void }) {
  const [abierta, setAbierta] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierta(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fuera); document.removeEventListener("keydown", esc); };
  }, [abierta]);

  const urgentes = alertas.some(a => a.urgente);

  return (
    <div ref={ref} className="relative">
      <button
        type="button" onClick={() => setAbierta(o => !o)}
        title={alertas.length ? `${alertas.length} recordatorios` : "Sin recordatorios"}
        className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Bell className="h-5 w-5" />
        {alertas.length > 0 && (
          <span className={cn(
            "absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white",
            urgentes ? "bg-red-500" : "bg-violet-500",
          )}>
            {alertas.length}
          </span>
        )}
      </button>

      {abierta && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-3xl border bg-popover p-3 shadow-xl">
          <p className="px-1 pb-2 text-sm font-semibold">Recordatorios</p>
          {alertas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
              <BellOff className="h-6 w-6" />
              Nada pendiente por ahora
            </div>
          ) : (
            <div className="max-h-[60vh] space-y-2 overflow-y-auto">
              {alertas.map(a => <FilaAlerta key={a.id} alerta={a} onHecha={onHecha} compacta />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Bloque "Para hoy" del dashboard */
export function AlertasHoy({ alertas, onHecha }: { alertas: Alerta[]; onHecha: (id: string) => void }) {
  if (alertas.length === 0) return null;
  return (
    <div className="rounded-3xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/50 dark:bg-amber-950/20 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Bell className="h-4.5 w-4.5 text-amber-600" />
        <h2 className="font-semibold">Para hoy y mañana</h2>
        <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-xs font-semibold text-amber-900">{alertas.length}</span>
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        {alertas.map(a => <FilaAlerta key={a.id} alerta={a} onHecha={onHecha} />)}
      </div>
    </div>
  );
}
