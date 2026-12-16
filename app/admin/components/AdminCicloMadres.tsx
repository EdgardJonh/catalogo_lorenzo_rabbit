"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { Conejo, Cruza, Gestacion, Parto } from "@/lib/supabase";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  AlertTriangle, Baby, CalendarHeart, Check, Eye, Footprints, Gift, Hand, Heart, Home, Info, Milk, Sparkles,
} from "lucide-react";
import { diasEntre, fechaCorta, hoyISO, relativo } from "./crianza";
import {
  DIAS_DESTETE, DIAS_ENTREGA, FASES, TIEMPOS,
  calcularCamadas, calcularCiclos, edadTexto, fechaCompleta,
  type Camada, type CicloMadre, type Fase, type Hito, type TipoHito,
} from "./ciclo";

interface Props {
  conejos: Conejo[];
  cruzas: Cruza[];
  gestaciones: Gestacion[];
  partos: Parto[];
}

const ICONOS: Record<TipoHito, ReactNode> = {
  cruza: <Heart className="h-4 w-4" />,
  palpacion: <Hand className="h-4 w-4" />,
  nidal: <Home className="h-4 w-4" />,
  parto: <Baby className="h-4 w-4" />,
  ojos: <Eye className="h-4 w-4" />,
  salen: <Footprints className="h-4 w-4" />,
  destete: <Milk className="h-4 w-4" />,
  entrega: <Gift className="h-4 w-4" />,
  lista: <Sparkles className="h-4 w-4" />,
};

const nombre = (c?: Conejo, id?: string) => c?.nombre || c?.id || id || "—";
const enDias = (d: number) => (d === 0 ? "hoy" : d === 1 ? "mañana" : d > 0 ? `en ${d} días` : d === -1 ? "ayer" : `hace ${-d} días`);

export default function AdminCicloMadres({ conejos, cruzas, gestaciones, partos }: Props) {
  const hoy = hoyISO();
  const ciclos = useMemo(() => calcularCiclos(conejos, cruzas, gestaciones, partos, hoy), [conejos, cruzas, gestaciones, partos, hoy]);
  const camadas = useMemo(() => calcularCamadas(conejos, cruzas, partos, hoy), [conejos, cruzas, partos, hoy]);
  const [filtro, setFiltro] = useState<Fase | "todas">("todas");

  const conteo = useMemo(() => {
    const c = {} as Record<Fase, number>;
    for (const x of ciclos) c[x.fase] = (c[x.fase] ?? 0) + 1;
    return c;
  }, [ciclos]);
  const visibles = filtro === "todas" ? ciclos : ciclos.filter(c => c.fase === filtro);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground">{fechaCompleta(hoy)}</p>
        <h1 className="text-2xl font-bold tracking-tight">Ciclo de las madres</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Celo → cruza → gestación → nidal → parto → lactancia → destete → reposo. Las fechas con «≈» son calculadas; se
          ajustan solas cuando registras la gestación o el parto.
        </p>
      </div>

      {/* ── Entregas ── */}
      <section className="space-y-3">
        <TituloSeccion icono={<Gift className="h-5 w-5" />} titulo="Entregas de conejitos"
          detalle={`Los conejitos se entregan a los ${DIAS_ENTREGA} días de vida (${edadTexto(DIAS_ENTREGA)}), contados desde que nacen.`} />
        {camadas.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No hay camadas pendientes de entrega. Cuando registres un parto, aquí aparecerá la fecha de entrega.
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {camadas.map(c => <TarjetaEntrega key={c.parto.id} camada={c} hoy={hoy} />)}
          </div>
        )}
      </section>

      {/* ── Madres ── */}
      <section className="space-y-3">
        <TituloSeccion icono={<CalendarHeart className="h-5 w-5" />} titulo="Línea de tiempo por madre"
          detalle="Cada madre con su ciclo actual, desde la cruza hasta que queda lista para la siguiente." />

        <div className="flex flex-wrap gap-2">
          <Chip activa={filtro === "todas"} onClick={() => setFiltro("todas")}>Todas · {ciclos.length}</Chip>
          {(Object.keys(FASES) as Fase[]).filter(f => conteo[f]).map(f => (
            <Chip key={f} activa={filtro === f} onClick={() => setFiltro(f)}>
              <span className={cn("h-2 w-2 rounded-full", FASES[f].punto)} />
              {FASES[f].nombre} · {conteo[f]}
            </Chip>
          ))}
        </div>

        {ciclos.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No hay madres registradas. Marca a tus hembras con la categoría «Madre» o «Reproductor» en Conejos.
          </Card>
        ) : (
          <div className="space-y-4">
            {visibles.map(c => <TarjetaMadre key={c.madre.id} ciclo={c} hoy={hoy} />)}
          </div>
        )}
      </section>

      {/* ── Tiempos ── */}
      <section className="space-y-3">
        <TituloSeccion icono={<Info className="h-5 w-5" />} titulo="Tiempos que se usan para calcular"
          detalle="Valores de referencia de cunicultura y guías veterinarias. Cada coneja puede variar un poco." />
        <Card className="divide-y overflow-hidden p-0">
          {TIEMPOS.map(t => (
            <div key={t.etapa} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[9rem_12rem_1fr] sm:gap-4">
              <span className="font-semibold">{t.etapa}</span>
              <span className="font-medium text-violet-600 dark:text-violet-400">{t.tiempo}</span>
              <span className="text-muted-foreground">{t.nota}</span>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}

/* ───────────────────────── Entregas ───────────────────────── */

function TarjetaEntrega({ camada: c, hoy }: { camada: Camada; hoy: string }) {
  const faltan = diasEntre(hoy, c.entregaISO);
  const listos = faltan <= 0;
  const progreso = Math.min(100, Math.max(0, (c.edad / DIAS_ENTREGA) * 100));
  const destete = (DIAS_DESTETE / DIAS_ENTREGA) * 100;
  const vivos = c.parto.gazaposVivos;

  return (
    <Card className={cn("overflow-hidden p-0", listos && "ring-2 ring-emerald-500")}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          <p className="truncate font-semibold">Camada de {nombre(c.madre, c.cruza?.idMadre)}</p>
          <p className="text-xs text-muted-foreground">
            {c.padre ? `Padre ${nombre(c.padre)} · ` : ""}
            {vivos != null ? `${vivos} ${vivos === 1 ? "gazapo vivo" : "gazapos vivos"}` : "Gazapos sin contar"}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-pink-100 px-2.5 py-1 text-xs font-semibold text-pink-700 dark:bg-pink-500/15 dark:text-pink-300">
          {edadTexto(c.edad)} de vida
        </span>
      </div>

      {/* Fecha de entrega destacada */}
      <div className={cn("mx-5 mt-4 rounded-xl px-4 py-3",
        listos ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200")}>
        <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
          {listos ? "Listos para entregar desde" : "Fecha de entrega"}
        </p>
        <p className="text-lg font-bold leading-tight">{fechaCompleta(c.entregaISO)}</p>
        <p className="text-sm font-medium opacity-90">
          {listos ? (faltan === 0 ? `¡Hoy cumplen ${DIAS_ENTREGA} días!` : `Cumplieron ${DIAS_ENTREGA} días ${enDias(faltan)}`) : `Faltan ${faltan} días · ${edadTexto(faltan)}`}
        </p>
      </div>

      {/* Progreso nacimiento → entrega */}
      <div className="px-5 pb-4 pt-4">
        <div className="relative h-2.5 rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-r from-pink-400 to-emerald-500" style={{ width: `${progreso}%` }} />
          <span className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 bg-foreground/40" style={{ left: `${destete}%` }} />
        </div>
        <div className="mt-2 grid grid-cols-3 text-xs">
          <div>
            <p className="text-muted-foreground">Nacieron</p>
            <p className="font-medium">{fechaCorta(c.nacimientoISO)}</p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">Destete</p>
            <p className="font-medium">{fechaCorta(c.desteteISO)}</p>
          </div>
          <div className="text-right">
            <p className="text-muted-foreground">Entrega</p>
            <p className="font-medium">{fechaCorta(c.entregaISO)}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* ───────────────────────── Madres ───────────────────────── */

function TarjetaMadre({ ciclo: c, hoy }: { ciclo: CicloMadre; hoy: string }) {
  const fase = FASES[c.fase];
  const foto = c.madre.fotoPrincipal;

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b px-5 py-4">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="h-11 w-11 rounded-full object-cover ring-2 ring-background" />
        ) : (
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-pink-100 text-lg text-pink-600">♀</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{nombre(c.madre)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {c.madre.raza}
            {c.cruza ? ` · Cruza ${c.cruza.id}` : ""}
            {c.padre ? ` con ${nombre(c.padre)}` : ""}
          </p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", fase.clase)}>{fase.nombre}</span>
      </div>

      <div className="space-y-4 px-5 py-4">
        <Resumen ciclo={c} hoy={hoy} />
        {c.cruzaISO && c.listaISO && <BarraCiclo ciclo={c} hoy={hoy} />}
        {c.hitos.length > 0 && <Hitos hitos={c.hitos} hoy={hoy} partoRegistrado={c.partoRegistrado} />}
      </div>
    </Card>
  );
}

/** Frase principal de lo que pasa hoy con la madre */
function Resumen({ ciclo: c, hoy }: { ciclo: CicloMadre; hoy: string }) {
  const aviso = (texto: ReactNode) => (
    <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{texto}</span>
    </p>
  );

  let principal: ReactNode;
  switch (c.fase) {
    case "sin_cruza":
      principal = "Todavía no tiene cruzas registradas. Cuando muestre celo (vulva rojiza o morada) se puede cruzar.";
      break;
    case "programada":
      principal = <>Cruza programada para el <b>{fechaCorta(c.cruzaISO!)}</b> ({enDias(diasEntre(hoy, c.cruzaISO!))}).</>;
      break;
    case "gestacion": {
      const dia = diasEntre(c.cruzaISO!, hoy);
      principal = <>Día <b>{dia}</b> de gestación. Poner el nidal el <b>{fechaCorta(c.nidalISO!)}</b> ({enDias(diasEntre(hoy, c.nidalISO!))}) y el parto se espera el <b>{fechaCorta(c.partoISO!)}</b>.</>;
      break;
    }
    case "nidal": {
      const dp = diasEntre(hoy, c.partoISO!);
      principal = dp >= 0
        ? <>Ya debe tener el nidal. Parto esperado el <b>{fechaCorta(c.partoISO!)}</b> ({enDias(dp)}). Día {diasEntre(c.cruzaISO!, hoy)} de gestación.</>
        : <>El parto estaba previsto para el <b>{fechaCorta(c.partoISO!)}</b> y aún no está registrado.</>;
      break;
    }
    case "lactancia": {
      const edad = diasEntre(c.partoISO!, hoy);
      principal = <>Amamantando gazapos de <b>{edadTexto(edad)}</b>. Destete el <b>{fechaCorta(c.desteteISO!)}</b> ({enDias(diasEntre(hoy, c.desteteISO!))}){c.entregaISO && <> y entrega el <b>{fechaCorta(c.entregaISO)}</b></>}.</>;
      break;
    }
    case "reposo":
      principal = <>Descansando después del destete. Lista para volver a cruzar el <b>{fechaCorta(c.listaISO!)}</b> ({enDias(diasEntre(hoy, c.listaISO!))}).</>;
      break;
    case "lista":
      principal = <>{c.listaISO ? <>Lista para cruzar desde el <b>{fechaCorta(c.listaISO)}</b>. </> : null}Revisa si está en celo: vulva rojiza o morada e hinchada.</>;
      break;
  }

  return (
    <div className="space-y-2">
      <p className="text-sm">{principal}</p>
      {c.partoAtrasado && c.fase === "nidal" && aviso(<>Si ya parió, registra el parto para calcular el destete y la entrega. Pasado el día 33, consulta al veterinario.</>)}
      {c.sinCrias && aviso("El parto se registró sin gazapos vivos; la madre pasa directo a reposo.")}
      {c.cruzaSinParto && aviso(<>La cruza {c.cruzaSinParto.id} del {c.cruzaSinParto.fechaCruza} no tiene parto registrado. Si no quedó preñada, márcala como cancelada.</>)}
    </div>
  );
}

const SEGMENTOS: { fase: Fase; desde: keyof CicloMadre; hasta: keyof CicloMadre; nombre: string }[] = [
  { fase: "gestacion", desde: "cruzaISO",   hasta: "nidalISO",   nombre: "Gestación" },
  { fase: "nidal",     desde: "nidalISO",   hasta: "partoISO",   nombre: "Nidal" },
  { fase: "lactancia", desde: "partoISO",   hasta: "desteteISO", nombre: "Lactancia" },
  { fase: "reposo",    desde: "desteteISO", hasta: "listaISO",   nombre: "Reposo" },
];

function BarraCiclo({ ciclo: c, hoy }: { ciclo: CicloMadre; hoy: string }) {
  const inicio = c.cruzaISO!;
  const total = Math.max(1, diasEntre(inicio, c.listaISO!));
  const pos = (iso: string) => Math.min(100, Math.max(0, (diasEntre(inicio, iso) / total) * 100));
  const hoyPos = pos(hoy);
  const fuera = hoy < inicio || hoy > c.listaISO!;

  return (
    <div>
      <div className="relative pt-5">
        {!fuera && (
          <div className="absolute top-0 -translate-x-1/2 text-[10px] font-bold uppercase text-foreground" style={{ left: `${hoyPos}%` }}>
            Hoy
          </div>
        )}
        <div className="flex h-3 overflow-hidden rounded-full bg-muted">
          {SEGMENTOS.map(s => {
            const ancho = pos(c[s.hasta] as string) - pos(c[s.desde] as string);
            if (ancho <= 0) return null;
            return (
              <div key={s.fase} title={s.nombre} style={{ width: `${ancho}%` }}
                className={cn(FASES[s.fase].punto, c.fase !== s.fase && "opacity-35")} />
            );
          })}
        </div>
        {!fuera && (
          <div className="absolute top-4 h-5 w-0.5 -translate-x-1/2 rounded bg-foreground" style={{ left: `${hoyPos}%` }} />
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SEGMENTOS.map(s => {
          const d = diasEntre(c[s.desde] as string, c[s.hasta] as string);
          if (d <= 0) return null;
          return (
            <span key={s.fase} className={cn("flex items-center gap-1.5", c.fase === s.fase && "font-semibold text-foreground")}>
              <span className={cn("h-2 w-2 rounded-full", FASES[s.fase].punto)} />
              {s.nombre} · {d} días
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Hitos({ hitos, hoy, partoRegistrado }: { hitos: Hito[]; hoy: string; partoRegistrado: boolean }) {
  return (
    <ol className="-mx-5 flex overflow-x-auto px-5 pb-1">
      {hitos.map((h, i) => {
        const d = diasEntre(hoy, h.fecha);
        // Después del parto solo cuenta como hecho si el parto se registró
        const despuesDelParto = !["cruza", "palpacion", "nidal", "parto"].includes(h.tipo);
        const atrasado = d < 0 && (h.tipo === "parto" ? !partoRegistrado : despuesDelParto && !partoRegistrado);
        const hecho = d < 0 && !atrasado;
        const esHoy = d === 0;
        const entrega = h.tipo === "entrega";

        return (
          <li key={h.tipo} className="relative min-w-[7.5rem] flex-1 pr-2">
            {i < hitos.length - 1 && (
              <span className={cn("absolute left-8 right-0 top-4 h-0.5", hecho ? "bg-emerald-400" : "bg-border")} />
            )}
            <div className={cn("relative flex h-8 w-8 items-center justify-center rounded-full border-2",
              hecho ? "border-emerald-500 bg-emerald-500 text-white"
              : esHoy ? "border-violet-600 bg-violet-600 text-white ring-4 ring-violet-200 dark:ring-violet-500/30"
              : atrasado ? "border-red-400 bg-red-50 text-red-600 dark:bg-red-500/10"
              : entrega ? "border-emerald-500 bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10"
              : "border-border bg-background text-muted-foreground")}>
              {hecho ? <Check className="h-4 w-4" /> : ICONOS[h.tipo]}
            </div>
            <p className={cn("mt-2 text-xs font-semibold", entrega && "text-emerald-600 dark:text-emerald-400")}>{h.nombre}</p>
            <p className="text-xs">{h.estimada ? "≈ " : ""}{fechaCorta(h.fecha)}</p>
            <p className={cn("text-[11px]",
              esHoy ? "font-semibold text-violet-600" : atrasado ? "text-red-600" : "text-muted-foreground")}>
              {atrasado && h.tipo === "parto" ? "Sin registrar" : relativo(d)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── Piezas ───────────────────────── */

function TituloSeccion({ icono, titulo, detalle }: { icono: ReactNode; titulo: string; detalle: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
        {icono}
      </span>
      <div>
        <h2 className="text-lg font-semibold leading-tight">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{detalle}</p>
      </div>
    </div>
  );
}

function Chip({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        activa ? "border-violet-600 bg-violet-600 text-white" : "bg-background hover:bg-muted")}>
      {children}
    </button>
  );
}
