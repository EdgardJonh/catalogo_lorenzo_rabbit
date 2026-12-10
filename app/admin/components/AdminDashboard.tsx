"use client";
import { useMemo, type ReactNode } from "react";
import { Conejo, Cruza, Gestacion, Parto } from "@/lib/supabase";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Baby, CalendarClock, Home, Rabbit, ChevronRight, PartyPopper } from "lucide-react";
import { convertDMYToYMD, sumarDias } from "./formDesign";

type Destino = "conejos" | "cruzas" | "gestaciones" | "partos";

interface Props {
  conejos: Conejo[];
  cruzas: Cruza[];
  gestaciones: Gestacion[];
  partos: Parto[];
  onNavigate: (tab: Destino) => void;
}

const DIAS_NIDAL = 28;
const DIAS_PARTO = 31;
/** Ventana de días hacia adelante para partos y nidales */
const VENTANA = 7;
/** Un parto estimado con más de estos días de atraso sin registrar se considera dato viejo */
const MAX_ATRASO = 15;

/** Fecha de hoy "YYYY-MM-DD" en hora local */
const hoyISO = () => {
  const f = new Date();
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};

/** Días entre dos fechas "YYYY-MM-DD" (b - a) */
const diasEntre = (a: string, b: string) => {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const fechaCorta = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${DIAS[new Date(y, m - 1, d).getDay()]} ${d} ${MESES[m - 1]}`;
};

/** "Hoy", "Mañana", "En 3 días", "Hace 2 días" */
const relativo = (dias: number) =>
  dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : dias > 0 ? `En ${dias} días` : dias === -1 ? "Ayer" : `Hace ${-dias} días`;

interface Prenez {
  cruza: Cruza;
  madre?: Conejo;
  padre?: Conejo;
  diasGestacion: number;
  partoISO: string;
  partoEstimado: boolean;
  nidalISO: string;
  nidalEstimado: boolean;
}

export default function AdminDashboard({ conejos, cruzas, gestaciones, partos, onNavigate }: Props) {
  const hoy = hoyISO();

  const datos = useMemo(() => {
    const porId = new Map(conejos.map(c => [c.id, c]));
    const conParto = new Set(partos.map(p => p.idCruza));
    const gestPorCruza = new Map(gestaciones.map(g => [g.idCruza, g]));

    // Preñeces en curso: cruzas sin parto, ni canceladas ni completadas,
    // que tienen gestación registrada o están "en proceso".
    const prenezes: Prenez[] = [];
    for (const cruza of cruzas) {
      if (cruza.estado === "cancelada" || cruza.estado === "completada" || conParto.has(cruza.id)) continue;
      const gest = gestPorCruza.get(cruza.id);
      if (!gest && cruza.estado !== "en_proceso") continue;
      const cruzaISO = convertDMYToYMD(cruza.fechaCruza);
      if (!cruzaISO) continue;

      const partoReg = convertDMYToYMD(gest?.fechaEstimadaParto || cruza.fechaPartoEsperado || "");
      const nidalReg = convertDMYToYMD(gest?.fechaColocarNidal || "");
      const partoISO = partoReg || sumarDias(cruzaISO, DIAS_PARTO);
      if (diasEntre(partoISO, hoy) > MAX_ATRASO) continue;

      prenezes.push({
        cruza,
        madre: porId.get(cruza.idMadre),
        padre: porId.get(cruza.idPadre),
        diasGestacion: Math.max(0, diasEntre(cruzaISO, hoy)),
        partoISO,
        partoEstimado: !partoReg,
        nidalISO: nidalReg || sumarDias(cruzaISO, DIAS_NIDAL),
        nidalEstimado: !nidalReg,
      });
    }

    const limite = sumarDias(hoy, VENTANA);
    const proximosPartos = prenezes
      .filter(p => p.partoISO <= limite)
      .sort((a, b) => a.partoISO.localeCompare(b.partoISO));
    // El nidal sigue pendiente mientras no llegue el parto
    const nidales = prenezes
      .filter(p => p.nidalISO <= limite && p.partoISO >= hoy)
      .sort((a, b) => a.nidalISO.localeCompare(b.nidalISO));
    const gestando = [...prenezes].sort((a, b) => b.diasGestacion - a.diasGestacion);
    const hembras = new Set(prenezes.map(p => p.cruza.idMadre)).size;

    const disponibles = conejos
      .filter(c => c.disponibilidad === "Disponible" && (c.categoria ?? "ventas") === "ventas")
      .sort((a, b) => convertDMYToYMD(b.fechaNacimiento).localeCompare(convertDMYToYMD(a.fechaNacimiento)));

    return { proximosPartos, nidales, gestando, hembras, disponibles };
  }, [conejos, cruzas, gestaciones, partos, hoy]);

  const [y, m, d] = hoy.split("-").map(Number);
  const fechaLarga = new Date(y, m - 1, d).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div>
        <p className="text-sm capitalize text-muted-foreground">{fechaLarga}</p>
        <h1 className="text-2xl font-bold tracking-tight">Resumen del criadero</h1>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Indicador
          titulo="Hembras gestando" valor={datos.hembras} icono={<Baby className="h-5 w-5" />}
          detalle={`${datos.gestando.length} ${datos.gestando.length === 1 ? "preñez" : "preñeces"} en curso`}
          clase="from-violet-500 to-fuchsia-500" onClick={() => onNavigate("gestaciones")}
        />
        <Indicador
          titulo="Partos en 7 días" valor={datos.proximosPartos.length} icono={<CalendarClock className="h-5 w-5" />}
          detalle={datos.proximosPartos[0] ? `Próximo: ${relativo(diasEntre(hoy, datos.proximosPartos[0].partoISO)).toLowerCase()}` : "Sin partos cercanos"}
          clase="from-rose-500 to-orange-400" onClick={() => onNavigate("partos")}
        />
        <Indicador
          titulo="Nidales por colocar" valor={datos.nidales.length} icono={<Home className="h-5 w-5" />}
          detalle={datos.nidales[0] ? `Próximo: ${relativo(diasEntre(hoy, datos.nidales[0].nidalISO)).toLowerCase()}` : "Nada pendiente"}
          clase="from-amber-500 to-yellow-400" onClick={() => onNavigate("gestaciones")}
        />
        <Indicador
          titulo="Conejitos disponibles" valor={datos.disponibles.length} icono={<Rabbit className="h-5 w-5" />}
          detalle="Listos para la venta"
          clase="from-sky-500 to-emerald-500" onClick={() => onNavigate("conejos")}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Próximos partos */}
        <Panel titulo="Próximos partos" subtitulo={`Esperados en los próximos ${VENTANA} días`} onVerTodo={() => onNavigate("partos")}>
          {datos.proximosPartos.length === 0 ? (
            <Vacio texto="No hay partos esperados esta semana" />
          ) : (
            datos.proximosPartos.map(p => {
              const dias = diasEntre(hoy, p.partoISO);
              return (
                <Fila
                  key={p.cruza.id} conejo={p.madre} nombreFallback={p.cruza.idMadre}
                  sub={`Cruza ${p.cruza.id} · ♂ ${p.padre?.nombre || p.cruza.idPadre}`}
                  fecha={fechaCorta(p.partoISO)} estimada={p.partoEstimado}
                  chip={dias < 0 ? `Atrasado ${-dias} ${-dias === 1 ? "día" : "días"}` : relativo(dias)}
                  tono={dias < 0 ? "rojo" : dias <= 1 ? "rosa" : "neutro"}
                />
              );
            })
          )}
        </Panel>

        {/* Nidales */}
        <Panel titulo="Nidales por colocar" subtitulo={`Hasta el ${fechaCorta(sumarDias(hoy, VENTANA))}, antes del parto`} onVerTodo={() => onNavigate("gestaciones")}>
          {datos.nidales.length === 0 ? (
            <Vacio texto="No hay nidales pendientes" />
          ) : (
            datos.nidales.map(p => {
              const dias = diasEntre(hoy, p.nidalISO);
              return (
                <Fila
                  key={p.cruza.id} conejo={p.madre} nombreFallback={p.cruza.idMadre}
                  sub={`Parto ${fechaCorta(p.partoISO)}${p.partoEstimado ? " (estimado)" : ""}`}
                  fecha={fechaCorta(p.nidalISO)} estimada={p.nidalEstimado}
                  chip={dias < 0 ? "Ya debería estar" : relativo(dias)}
                  tono={dias <= 0 ? "ambar" : "neutro"}
                />
              );
            })
          )}
        </Panel>
      </div>

      {/* Hembras gestando */}
      <Panel titulo="Hembras gestando" subtitulo={`Avance de la gestación (${DIAS_PARTO} días aprox.)`} onVerTodo={() => onNavigate("gestaciones")}>
        {datos.gestando.length === 0 ? (
          <Vacio texto="No hay hembras gestando ahora" />
        ) : (
          <div className="grid gap-3 p-1 sm:grid-cols-2 xl:grid-cols-3">
            {datos.gestando.map(p => {
              const pct = Math.min(100, Math.round((p.diasGestacion / DIAS_PARTO) * 100));
              return (
                <div key={p.cruza.id} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
                  <Foto conejo={p.madre} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-semibold">♀ {p.madre?.nombre || p.cruza.idMadre}</p>
                      <span className="shrink-0 text-xs font-medium text-violet-600">Día {p.diasGestacion}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-violet-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">Parto {fechaCorta(p.partoISO)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Disponibles */}
      <Panel titulo="Conejitos disponibles" subtitulo="Los más jóvenes primero" onVerTodo={() => onNavigate("conejos")}>
        {datos.disponibles.length === 0 ? (
          <Vacio texto="No hay conejitos disponibles para la venta" />
        ) : (
          <div className="grid grid-cols-2 gap-3 p-1 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {datos.disponibles.slice(0, 12).map(c => {
              const final = c.tieneDescuento && c.porcentajeDescuento ? Math.round(c.precio * (1 - c.porcentajeDescuento / 100)) : c.precio;
              return (
                <div key={c.id} className="overflow-hidden rounded-2xl border bg-card">
                  <div className="aspect-square bg-muted">
                    {c.fotoPrincipal ? (
                      <img src={c.fotoPrincipal} alt={c.nombre || c.id} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground"><Rabbit className="h-8 w-8" /></div>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-sm font-semibold">{c.nombre || c.id}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.raza} · {c.sexo}</p>
                    <p className="mt-1 text-sm font-bold text-emerald-600">
                      ${final.toLocaleString("es")}
                      {final !== c.precio && <span className="ml-1.5 text-xs font-normal text-muted-foreground line-through">${c.precio.toLocaleString("es")}</span>}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {datos.disponibles.length > 12 && (
          <p className="px-1 pt-3 text-center text-xs text-muted-foreground">y {datos.disponibles.length - 12} más…</p>
        )}
      </Panel>
    </div>
  );
}

/* ── Piezas ── */

function Indicador({ titulo, valor, detalle, icono, clase, onClick }: {
  titulo: string; valor: number; detalle: string; icono: ReactNode; clase: string; onClick: () => void;
}) {
  return (
    <button
      type="button" onClick={onClick}
      className={cn("relative overflow-hidden rounded-3xl bg-gradient-to-br p-4 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 sm:p-5", clase)}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-white/85 sm:text-sm">{titulo}</p>
        <span className="rounded-xl bg-white/20 p-2">{icono}</span>
      </div>
      <p className="mt-2 text-4xl font-bold leading-none">{valor}</p>
      <p className="mt-2 truncate text-xs text-white/85">{detalle}</p>
    </button>
  );
}

function Panel({ titulo, subtitulo, onVerTodo, children }: { titulo: string; subtitulo: string; onVerTodo: () => void; children: ReactNode }) {
  return (
    <Card className="gap-0 rounded-3xl p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{titulo}</h2>
          <p className="text-xs text-muted-foreground">{subtitulo}</p>
        </div>
        <button type="button" onClick={onVerTodo} className="flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-1 text-xs font-medium text-violet-600 hover:bg-violet-50">
          Ver todo <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-2">{children}</div>
    </Card>
  );
}

function Foto({ conejo }: { conejo?: Conejo }) {
  return conejo?.fotoPrincipal ? (
    <img src={conejo.fotoPrincipal} alt={conejo.nombre || conejo.id} className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" />
  ) : (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-lg text-rose-500">♀</div>
  );
}

const TONOS = {
  rojo: "bg-red-100 text-red-700",
  rosa: "bg-rose-100 text-rose-700",
  ambar: "bg-amber-100 text-amber-800",
  neutro: "bg-muted text-foreground",
};

function Fila({ conejo, nombreFallback, sub, fecha, estimada, chip, tono }: {
  conejo?: Conejo; nombreFallback: string; sub: string; fecha: string; estimada: boolean; chip: string; tono: keyof typeof TONOS;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card p-2.5">
      <Foto conejo={conejo} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">♀ {conejo?.nombre || nombreFallback}</p>
        <p className="truncate text-xs text-muted-foreground">{sub}</p>
      </div>
      <div className="shrink-0 text-right">
        <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", TONOS[tono])}>{chip}</span>
        <p className="mt-1 text-xs capitalize text-muted-foreground" title={estimada ? "Calculada desde la fecha de cruza" : undefined}>
          {estimada && "≈ "}{fecha}
        </p>
      </div>
    </div>
  );
}

function Vacio({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-8 text-center text-sm text-muted-foreground">
      <PartyPopper className="h-6 w-6 text-violet-400" />
      {texto}
    </div>
  );
}
