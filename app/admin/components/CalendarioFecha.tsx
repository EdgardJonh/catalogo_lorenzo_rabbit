"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const DIAS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];

/** Fecha local → "YYYY-MM-DD" (sin pasar por UTC, para no correr el día) */
const aISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "YYYY-MM-DD" → { año, mes (0-11) } o null */
const mesDe = (iso: string | null | undefined) => {
  const m = iso ? /^(\d{4})-(\d{2})-\d{2}$/.exec(iso) : null;
  return m ? { anio: Number(m[1]), mes: Number(m[2]) - 1 } : null;
};

interface CalendarioFechaProps {
  /** Fecha elegida, "YYYY-MM-DD" o "" */
  value: string;
  onChange: (iso: string) => void;
  /** Fecha sugerida que se marca en el calendario (ej. parto esperado), "YYYY-MM-DD" */
  fechaSugerida?: string | null;
  etiquetaSugerida?: string;
  /** Otras fechas a marcar (ej. fecha de cruza como referencia), con su color y leyenda */
  marcas?: { iso: string; etiqueta: string; clase: string }[];
  /** Muestra botones « » para saltar de año (útil para fechas de nacimiento) */
  saltoAnual?: boolean;
  /** Leyenda del día elegido (por defecto "Elegida") */
  etiquetaElegida?: string;
}

/**
 * Calendario mensual siempre visible.
 * Marca: el día elegido (círculo lleno), la fecha sugerida (círculo suave) y hoy (texto en color).
 */
export default function CalendarioFecha({ value, onChange, fechaSugerida, etiquetaSugerida = "Fecha sugerida", marcas = [], saltoAnual = false, etiquetaElegida = "Elegida" }: CalendarioFechaProps) {
  const marcaDe = (iso: string) => marcas.find((m) => m.iso === iso);
  const hoyISO = aISO(new Date());
  const inicial = mesDe(value) ?? mesDe(fechaSugerida) ?? mesDe(hoyISO)!;
  const [vista, setVista] = useState(inicial);

  // Si cambia la fecha sugerida (otra cruza) y aún no hay fecha elegida, ir a ese mes
  useEffect(() => {
    const m = mesDe(fechaSugerida);
    if (m && !value) setVista(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fechaSugerida]);

  // Si la fecha elegida cambia desde fuera, mostrar su mes
  useEffect(() => {
    const m = mesDe(value);
    if (m) setVista(m);
  }, [value]);

  const celdas = useMemo(() => {
    const primero = new Date(vista.anio, vista.mes, 1);
    const desfase = (primero.getDay() + 6) % 7; // lunes = 0
    const diasMes = new Date(vista.anio, vista.mes + 1, 0).getDate();
    const out: (string | null)[] = Array(desfase).fill(null);
    for (let d = 1; d <= diasMes; d++) out.push(aISO(new Date(vista.anio, vista.mes, d)));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [vista]);

  const mover = (delta: number) =>
    setVista(({ anio, mes }) => {
      const d = new Date(anio, mes + delta, 1);
      return { anio: d.getFullYear(), mes: d.getMonth() };
    });

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-base font-bold text-foreground">
          {MESES[vista.mes]} <span className="font-medium text-muted-foreground">{vista.anio}</span>
        </p>
        <div className="flex gap-1">
          {saltoAnual && (
            <button type="button" onClick={() => mover(-12)} title="Año anterior"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <ChevronsLeft className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={() => mover(-1)} title="Mes anterior"
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => mover(1)} title="Mes siguiente"
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronRight className="h-4 w-4" />
          </button>
          {saltoAnual && (
            <button type="button" onClick={() => mover(12)} title="Año siguiente"
              className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <ChevronsRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {DIAS.map((d) => (
          <span key={d} className="pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{d}</span>
        ))}
        {celdas.map((iso, i) => {
          if (!iso) return <span key={`v${i}`} />;
          const elegido = iso === value;
          const sugerido = iso === fechaSugerida;
          const hoy = iso === hoyISO;
          const marca = marcaDe(iso);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onChange(iso)}
              aria-pressed={elegido}
              aria-label={`${Number(iso.slice(8))} de ${MESES[vista.mes]} ${vista.anio}${sugerido ? ` (${etiquetaSugerida})` : ""}${marca ? ` (${marca.etiqueta})` : ""}`}
              className={cn(
                "mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition-colors",
                elegido
                  ? "bg-violet-500 font-semibold text-white shadow-md shadow-violet-500/30"
                  : sugerido
                    ? "bg-violet-100 font-semibold text-violet-700 ring-1 ring-violet-300"
                    : marca
                      ? cn("font-semibold", marca.clase)
                      : "text-foreground hover:bg-muted",
                hoy && !elegido && "font-bold text-violet-600"
              )}
            >
              {Number(iso.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-500" /> {etiquetaElegida}</span>
        {fechaSugerida && (
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-100 ring-1 ring-violet-300" /> {etiquetaSugerida}</span>
        )}
        {marcas.map((m) => (
          <span key={m.etiqueta} className="flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded-full", m.clase)} /> {m.etiqueta}</span>
        ))}
        <span className="flex items-center gap-1.5"><span className="font-bold text-violet-600">{Number(hoyISO.slice(8))}</span> Hoy</span>
      </div>
    </div>
  );
}

/** Una fecha editable dentro de CalendarioVariasFechas */
export interface CampoFecha {
  clave: string;
  etiqueta: string;
  valor: string;
  onChange: (iso: string) => void;
  requerido?: boolean;
  /** Clases del círculo con que se marca esta fecha cuando no es la pestaña activa */
  clase: string;
}

/**
 * Un solo calendario para varias fechas: pestañas arriba eligen qué fecha se edita;
 * las demás quedan marcadas con su color. `referencias` son fechas fijas solo de referencia.
 */
export function CalendarioVariasFechas({
  campos, referencias = [], saltoAnual,
}: { campos: CampoFecha[]; referencias?: { iso: string; etiqueta: string; clase: string }[]; saltoAnual?: boolean }) {
  const [activa, setActiva] = useState(campos[0]?.clave);
  const campo = campos.find((c) => c.clave === activa) ?? campos[0];
  const marcas = [
    ...referencias,
    ...campos.filter((c) => c.clave !== campo.clave && c.valor).map((c) => ({ iso: c.valor, etiqueta: c.etiqueta, clase: c.clase })),
  ];
  const aDMY = (iso: string) => iso.split("-").reverse().join("-");

  return (
    <div>
      <div className="mb-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${campos.length}, minmax(0, 1fr))` }} role="tablist">
        {campos.map((c) => {
          const sel = c.clave === campo.clave;
          return (
            <button
              key={c.clave}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => setActiva(c.clave)}
              className={cn(
                "rounded-xl border px-2.5 py-2 text-left transition-colors",
                sel ? "border-violet-400 bg-violet-50 ring-2 ring-violet-200" : "border-border bg-background hover:border-violet-300"
              )}
            >
              <span className="block truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {c.etiqueta}{c.requerido && <span className="text-destructive"> *</span>}
              </span>
              <span className={cn("block text-sm font-semibold", c.valor ? "text-foreground" : "text-muted-foreground")}>
                {c.valor ? aDMY(c.valor) : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <CalendarioFecha
        value={campo.valor}
        onChange={campo.onChange}
        marcas={marcas}
        saltoAnual={saltoAnual}
        etiquetaElegida={campo.etiqueta}
      />
      {campo.valor && !campo.requerido && (
        <button type="button" onClick={() => campo.onChange("")} className="mt-2 text-xs text-muted-foreground underline-offset-2 hover:text-destructive hover:underline">
          Quitar {campo.etiqueta.toLowerCase()}
        </button>
      )}
    </div>
  );
}
