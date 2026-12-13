"use client";

export type SeccionCatalogo = "todos" | "nueva-camada" | "otros" | "reproductores";

interface CatalogoMenuProps {
  seccionActiva: SeccionCatalogo;
  onSeccionChange: (seccion: SeccionCatalogo) => void;
  contadores: Record<SeccionCatalogo, number>;
  razas: string[];
  raza: string;
  onRazaChange: (raza: string) => void;
  sexo: string;
  onSexoChange: (sexo: string) => void;
}

const SECCIONES: { id: SeccionCatalogo; label: string; emoji: string }[] = [
  { id: "todos", label: "Todos", emoji: "🐾" },
  { id: "nueva-camada", label: "Nueva camada", emoji: "🍼" },
  { id: "otros", label: "Jóvenes y adultos", emoji: "🐇" },
  { id: "reproductores", label: "Reproductores", emoji: "🌱" },
];

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
        activo
          ? "border-violet-600 bg-violet-600 text-white"
          : "border-gray-200 bg-white text-gray-600 hover:border-violet-300 hover:text-violet-700"
      }`}
    >
      {children}
    </button>
  );
}

export default function CatalogoMenu({
  seccionActiva, onSeccionChange, contadores, razas, raza, onRazaChange, sexo, onSexoChange,
}: CatalogoMenuProps) {
  return (
    <div className="space-y-3">
      {/* Secciones */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-black/5">
          {SECCIONES.filter(s => s.id === "todos" || contadores[s.id] > 0).map(s => {
            const activa = seccionActiva === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSeccionChange(s.id)}
                aria-pressed={activa}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
                  activa ? "bg-violet-600 text-white shadow-md shadow-violet-600/25" : "text-gray-600 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                <span aria-hidden>{s.emoji}</span>
                {s.label}
                <span className={`rounded-full px-2 py-0.5 text-xs ${activa ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>
                  {contadores[s.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtros */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {razas.length > 1 && (
          <>
            <Chip activo={raza === ""} onClick={() => onRazaChange("")}>Todas las razas</Chip>
            {razas.map(r => (
              <Chip key={r} activo={raza === r} onClick={() => onRazaChange(raza === r ? "" : r)}>{r}</Chip>
            ))}
            <span className="mx-1 h-5 w-px shrink-0 bg-gray-200" aria-hidden />
          </>
        )}
        <Chip activo={sexo === "Macho"} onClick={() => onSexoChange(sexo === "Macho" ? "" : "Macho")}>♂ Machos</Chip>
        <Chip activo={sexo === "Hembra"} onClick={() => onSexoChange(sexo === "Hembra" ? "" : "Hembra")}>♀ Hembras</Chip>
      </div>
    </div>
  );
}
