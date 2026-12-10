/**
 * Piezas visuales compartidas por los formularios del admin (conejo, cruza,
 * gestación y parto), para que todos tengan el mismo diseño: tonos violeta,
 * esquinas muy redondeadas, secciones con título grande y paneles suaves.
 */
import { ReactNode } from "react";
import { Loader2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Clase para inputs de texto/número con el estilo de los formularios */
export const campoSuave =
  "h-11 w-full rounded-xl border border-input bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-violet-400 focus-visible:ring-3 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60";

/** Clase para textarea con el estilo de los formularios */
export const textareaSuave =
  "w-full resize-none rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-violet-400 focus-visible:ring-3 focus-visible:ring-violet-200";

/** Cabecera: título + etiqueta violeta con el ID + botón cerrar */
export function EncabezadoFormulario({
  titulo, id, onIdChange, idEditable = false, cargandoId = false, onCancel,
}: {
  titulo: string;
  id: string;
  onIdChange?: (v: string) => void;
  idEditable?: boolean;
  cargandoId?: boolean;
  onCancel: () => void;
}) {
  return (
    <CardHeader className="flex flex-row items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <CardTitle className="text-xl">{titulo}</CardTitle>
        <span className="relative inline-flex items-center">
          <input
            aria-label="ID"
            value={cargandoId ? "Generando…" : id}
            onChange={(e) => onIdChange?.(e.target.value)}
            readOnly={!idEditable || cargandoId}
            required
            className={cn(
              "w-32 rounded-full bg-violet-100 px-3 py-1 font-mono text-xs font-semibold text-violet-700 outline-none",
              idEditable ? "focus-visible:ring-2 focus-visible:ring-violet-300" : "cursor-default"
            )}
          />
          {cargandoId && <Loader2 className="absolute right-2 h-3.5 w-3.5 animate-spin text-violet-500" />}
        </span>
      </div>
      <Button type="button" variant="ghost" size="icon" onClick={onCancel} title="Cerrar"><X className="h-4 w-4" /></Button>
    </CardHeader>
  );
}

/** Sección con título grande. `panel` la envuelve en un recuadro suave (como el calendario). */
export function Seccion({
  titulo, icono, requerido, panel, className, children, extra, paso, descripcion,
}: {
  titulo: string;
  icono?: ReactNode;
  requerido?: boolean;
  panel?: boolean;
  className?: string;
  children: ReactNode;
  /** Contenido a la derecha del título (ej. un botón) */
  extra?: ReactNode;
  /** Número de paso, se muestra en un círculo violeta en lugar del ícono */
  paso?: number;
  /** Texto corto de ayuda bajo el título */
  descripcion?: string;
}) {
  return (
    <section className={cn(panel && "rounded-2xl border border-border bg-muted/30 p-4 sm:p-5", className)}>
      <div className={cn("flex items-start justify-between gap-2", descripcion ? "mb-4" : "mb-3")}>
        <div>
        <h3 className="flex items-center gap-2.5 text-lg font-bold text-foreground">
          {paso !== undefined && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500 text-sm font-bold text-white shadow-sm shadow-violet-500/30">{paso}</span>
          )}
          {icono && paso === undefined && <span className="text-violet-500 [&_svg]:h-5 [&_svg]:w-5">{icono}</span>}
          {titulo}
          {requerido && <span className="text-destructive">*</span>}
        </h3>
        {descripcion && <p className={cn("mt-1 text-xs text-muted-foreground", paso !== undefined && "pl-[2.375rem]")}>{descripcion}</p>}
        </div>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** Etiqueta pequeña para un campo dentro de una sección */
export function Etiqueta({ children, requerido, htmlFor }: { children: ReactNode; requerido?: boolean; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}{requerido && <span className="text-destructive"> *</span>}
    </label>
  );
}

/** Grupo de pastillas para elegir una opción (reemplaza selects cortos) */
export function Pastillas<T extends string>({
  opciones, valor, onChange, disabled,
}: {
  opciones: { value: T; label: ReactNode; activa?: string }[];
  valor: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {opciones.map((o) => {
        const activa = o.value === valor;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={activa}
            disabled={disabled && !activa}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              activa
                ? (o.activa ?? "border-violet-500 bg-violet-500 text-white shadow-md shadow-violet-500/25")
                : "border-border bg-background text-muted-foreground hover:border-violet-300 hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Botones Cancelar / Guardar al pie del formulario */
export function PieFormulario({ guardando, textoGuardar, onCancel }: { guardando: boolean; textoGuardar: string; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-3 border-t border-border pt-5">
      <Button type="button" variant="outline" onClick={onCancel} className="rounded-full px-5">Cancelar</Button>
      <Button type="submit" disabled={guardando} className="rounded-full bg-violet-600 px-5 text-white hover:bg-violet-700">
        {guardando ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</> : <><Save className="mr-2 h-4 w-4" />{textoGuardar}</>}
      </Button>
    </div>
  );
}

/** "YYYY-MM-DD" → "DD-MM-YYYY" para mostrar */
export const aDMY = (iso: string) => (iso ? iso.split("-").reverse().join("-") : "");

/** "DD-MM-YYYY" o "YYYY-MM-DD" → "YYYY-MM-DD" */
export const convertDMYToYMD = (dmy: string): string => {
  if (!dmy) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dmy)) return dmy;
  const p = dmy.split("-");
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : dmy;
};

/** Suma días a una fecha "YYYY-MM-DD" (en hora local) */
export const sumarDias = (iso: string, dias: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(y, m - 1, d + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};
