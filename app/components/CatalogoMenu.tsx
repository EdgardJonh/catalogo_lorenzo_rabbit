"use client";
import { useEffect, type ReactNode } from "react";
import { FaCheck, FaTimes, FaSlidersH } from "react-icons/fa";
import { formatoCLP } from "./catalogo";

export type SeccionCatalogo = "todos" | "nueva-camada" | "otros" | "reproductores";

export interface Filtros {
  seccion: SeccionCatalogo;
  razas: string[];
  sexos: string[];
  soloDisponibles: boolean;
  /** Rango de precio elegido; null = sin límite */
  precio: [number, number] | null;
}

export const FILTROS_INICIALES: Filtros = { seccion: "todos", razas: [], sexos: [], soloDisponibles: false, precio: null };

/** Cuántos filtros hay activos (para el botón "Filtros (n)") */
export const contarFiltros = (f: Filtros) =>
  (f.seccion !== "todos" ? 1 : 0) + f.razas.length + f.sexos.length + (f.soloDisponibles ? 1 : 0) + (f.precio ? 1 : 0);

interface CatalogoMenuProps {
  filtros: Filtros;
  onChange: (f: Filtros) => void;
  contadores: Record<SeccionCatalogo, number>;
  razas: string[];
  rangoPrecio: [number, number];
  resultados: number;
  /** Panel de celular abierto */
  abierto: boolean;
  onCerrar: () => void;
}

const SECCIONES: { id: SeccionCatalogo; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "nueva-camada", label: "Nueva camada" },
  { id: "otros", label: "Jóvenes y adultos" },
  { id: "reproductores", label: "Reproductores" },
];

const SEXOS = [
  { valor: "Macho", label: "Macho", punto: "bg-sky-500" },
  { valor: "Hembra", label: "Hembra", punto: "bg-pink-500" },
];

const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v]);

/* ── Piezas ── */

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
      <legend className="mb-2.5 text-sm font-bold text-gray-900">{titulo}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** Opción con circulito: radio (un solo valor) o check (varios). */
function Opcion({ activa, onClick, children, tipo = "check", punto, cantidad }: {
  activa: boolean; onClick: () => void; children: ReactNode; tipo?: "radio" | "check"; punto?: string; cantidad?: number;
}) {
  return (
    <button
      type="button"
      role={tipo === "radio" ? "radio" : "checkbox"}
      aria-checked={activa}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm transition-colors ${
        activa ? "border-violet-500 bg-violet-50 font-semibold text-violet-800" : "border-gray-200 bg-white text-gray-700 hover:border-violet-300"
      }`}
    >
      {punto ? (
        <span className={`flex h-5 w-5 items-center justify-center rounded-full ${punto} ${activa ? "ring-2 ring-violet-500 ring-offset-1" : ""}`}>
          {activa && <FaCheck className="text-[9px] text-white" />}
        </span>
      ) : (
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${activa ? "border-violet-600 bg-violet-600" : "border-gray-300 bg-white"}`}>
          {activa && (tipo === "radio" ? <span className="h-2 w-2 rounded-full bg-white" /> : <FaCheck className="text-[9px] text-white" />)}
        </span>
      )}
      {children}
      {cantidad !== undefined && <span className={`text-xs ${activa ? "text-violet-600" : "text-gray-400"}`}>{cantidad}</span>}
    </button>
  );
}

/** Rango de precio con dos controles sobre la misma barra */
function RangoPrecio({ min, max, valor, onChange }: { min: number; max: number; valor: [number, number]; onChange: (v: [number, number]) => void }) {
  const paso = Math.max(1000, Math.round((max - min) / 50 / 1000) * 1000);
  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const control =
    "pointer-events-none absolute inset-x-0 top-1/2 h-0 w-full -translate-y-1/2 appearance-none bg-transparent " +
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-violet-600 [&::-webkit-slider-thumb]:shadow-md " +
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-violet-600";
  return (
    <div className="w-full">
      <div className="mb-3 flex justify-between text-sm font-semibold text-gray-800">
        <span>{formatoCLP(valor[0])}</span>
        <span>{formatoCLP(valor[1])}</span>
      </div>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gray-200" />
        <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-violet-500" style={{ left: `${pct(valor[0])}%`, right: `${100 - pct(valor[1])}%` }} />
        <input
          type="range" min={min} max={max} step={paso} value={valor[0]} aria-label="Precio mínimo"
          onChange={e => onChange([Math.min(Number(e.target.value), valor[1]), valor[1]])}
          className={control}
        />
        <input
          type="range" min={min} max={max} step={paso} value={valor[1]} aria-label="Precio máximo"
          onChange={e => onChange([valor[0], Math.max(Number(e.target.value), valor[0])])}
          className={control}
        />
      </div>
    </div>
  );
}

function Contenido({ filtros, onChange, contadores, razas, rangoPrecio }: Omit<CatalogoMenuProps, "abierto" | "onCerrar" | "resultados">) {
  const set = (p: Partial<Filtros>) => onChange({ ...filtros, ...p });
  const hayRango = rangoPrecio[1] > rangoPrecio[0];
  return (
    <div className="space-y-4">
      <Grupo titulo="Categoría">
        {SECCIONES.filter(s => s.id === "todos" || contadores[s.id] > 0).map(s => (
          <Opcion key={s.id} tipo="radio" activa={filtros.seccion === s.id} onClick={() => set({ seccion: s.id })} cantidad={contadores[s.id]}>
            {s.label}
          </Opcion>
        ))}
      </Grupo>

      {razas.length > 1 && (
        <Grupo titulo="Raza">
          {razas.map(r => (
            <Opcion key={r} activa={filtros.razas.includes(r)} onClick={() => set({ razas: alternar(filtros.razas, r) })}>{r}</Opcion>
          ))}
        </Grupo>
      )}

      <Grupo titulo="Sexo">
        {SEXOS.map(s => (
          <Opcion key={s.valor} punto={s.punto} activa={filtros.sexos.includes(s.valor)} onClick={() => set({ sexos: alternar(filtros.sexos, s.valor) })}>
            {s.label}
          </Opcion>
        ))}
      </Grupo>

      <Grupo titulo="Disponibilidad">
        <Opcion tipo="radio" activa={!filtros.soloDisponibles} onClick={() => set({ soloDisponibles: false })}>Todos</Opcion>
        <Opcion tipo="radio" activa={filtros.soloDisponibles} onClick={() => set({ soloDisponibles: true })}>Solo disponibles</Opcion>
      </Grupo>

      {hayRango && (
        <Grupo titulo="Precio">
          <RangoPrecio
            min={rangoPrecio[0]} max={rangoPrecio[1]}
            valor={filtros.precio ?? rangoPrecio}
            onChange={v => set({ precio: v[0] === rangoPrecio[0] && v[1] === rangoPrecio[1] ? null : v })}
          />
        </Grupo>
      )}
    </div>
  );
}

export default function CatalogoMenu(props: CatalogoMenuProps) {
  const { filtros, onChange, resultados, abierto, onCerrar } = props;
  const activos = contarFiltros(filtros);

  // Bloquear el scroll de la página con el panel de celular abierto
  useEffect(() => {
    if (!abierto) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", esc); };
  }, [abierto, onCerrar]);

  const encabezado = (
    <div className="mb-4 flex items-center justify-between">
      <p className="flex items-center gap-2 text-base font-bold text-gray-900"><FaSlidersH className="text-violet-600" /> Filtros</p>
      {activos > 0 && (
        <button type="button" onClick={() => onChange(FILTROS_INICIALES)} className="text-sm font-semibold text-violet-700 hover:underline">
          Limpiar ({activos})
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Computador: barra lateral */}
      <aside className="sticky top-20 hidden max-h-[calc(100vh-6rem)] overflow-y-auto rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 lg:block">
        {encabezado}
        <Contenido {...props} />
      </aside>

      {/* Celular: panel desde abajo */}
      {abierto && (
        <div className="fixed inset-0 z-[60] flex items-end bg-black/50 backdrop-blur-sm lg:hidden" onClick={onCerrar} role="dialog" aria-modal="true" aria-label="Filtros">
          <div className="flex max-h-[85vh] w-full flex-col rounded-t-[2rem] bg-white" onClick={e => e.stopPropagation()}>
            <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-gray-200" aria-hidden />
            <div className="flex items-center justify-between px-5 pt-3">
              <div className="flex-1">{encabezado}</div>
              <button type="button" onClick={onCerrar} className="mb-4 ml-3 rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Cerrar filtros">
                <FaTimes />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 pb-4">
              <Contenido {...props} />
            </div>
            <div className="border-t p-4">
              <button type="button" onClick={onCerrar} className="w-full rounded-2xl bg-violet-600 py-3.5 font-bold text-white hover:bg-violet-700">
                Ver {resultados} {resultados === 1 ? "conejito" : "conejitos"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
