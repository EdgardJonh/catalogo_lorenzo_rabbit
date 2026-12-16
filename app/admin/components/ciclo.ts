/**
 * Ciclo reproductivo de cada madre: celo → cruza → gestación → nidal → parto
 * → lactancia → destete → reposo → lista para cruzar otra vez.
 *
 * Tiempos de referencia (cunicultura y guías veterinarias):
 * - Gestación: 31 días (normal entre 30 y 33).
 * - Nidal: se coloca el día 28 de gestación, unos 3 días antes del parto.
 * - Palpación para confirmar preñez: días 10 a 14 (se usa el 12).
 * - Los gazapos abren los ojos a los 10-12 días y salen del nido hacia los 21.
 * - Destete: 5 semanas (35 días), dentro del rango habitual de 4 a 6 semanas.
 * - Entrega a su nueva familia: 45 días (6 semanas y media), 10 días después del destete
 *   para que se adapten a comer solos. Las guías de bienestar recomiendan 8 semanas como ideal.
 * - Reposo de la madre después del destete: 14 días antes de volver a cruzarla.
 */
import type { Conejo, Cruza, Gestacion, Parto } from "@/lib/supabase";
import { DIAS_NIDAL, DIAS_PARTO, MAX_ATRASO, convertDMYToYMD, diasEntre, sumarDias } from "./crianza";

export const DIAS_PALPACION = 12;
export const DIAS_OJOS = 12;
export const DIAS_SALEN_NIDO = 21;
export const DIAS_DESTETE = 35;
export const DIAS_ENTREGA = 45;
export const DIAS_REPOSO = 14;

/** Tabla de tiempos para mostrar en pantalla */
export const TIEMPOS: { etapa: string; tiempo: string; nota: string }[] = [
  { etapa: "Celo", tiempo: "Sin ciclo fijo", nota: "La coneja ovula con la monta. Está receptiva cuando la vulva se ve rojiza o morada e hinchada." },
  { etapa: "Palpación", tiempo: `Día ${DIAS_PALPACION} tras la cruza`, nota: "Entre los días 10 y 14 se pueden palpar los embriones para confirmar la preñez." },
  { etapa: "Nidal", tiempo: `Día ${DIAS_NIDAL} tras la cruza`, nota: "Unos 3 días antes del parto, con paja limpia. La madre se arranca pelo para el nido." },
  { etapa: "Parto", tiempo: `Día ${DIAS_PARTO} tras la cruza`, nota: "Lo normal es entre los días 30 y 33. Si pasa del 33, consulta al veterinario." },
  { etapa: "Ojos abiertos", tiempo: `${DIAS_OJOS} días de vida`, nota: "Entre los 10 y 12 días los gazapos abren los ojos." },
  { etapa: "Salen del nido", tiempo: `${DIAS_SALEN_NIDO} días de vida`, nota: "Empiezan a comer heno y pellet. Se puede retirar el nidal." },
  { etapa: "Destete", tiempo: `${DIAS_DESTETE} días (${edadTexto(DIAS_DESTETE)})`, nota: "Se separan de la madre. Mantener el mismo alimento que comían con ella." },
  { etapa: "Entrega", tiempo: `${DIAS_ENTREGA} días (${edadTexto(DIAS_ENTREGA)})`, nota: "Van a su nuevo hogar 10 días después del destete, ya desparasitados y comiendo solos." },
  { etapa: "Reposo", tiempo: `${DIAS_REPOSO} días tras el destete`, nota: "La madre recupera peso y condición antes de la siguiente cruza." },
];

export type Fase = "sin_cruza" | "programada" | "gestacion" | "nidal" | "lactancia" | "reposo" | "lista";

export const FASES: Record<Fase, { nombre: string; clase: string; punto: string }> = {
  sin_cruza:  { nombre: "Sin cruzas",          clase: "bg-muted text-muted-foreground",                                   punto: "bg-gray-400" },
  programada: { nombre: "Cruza programada",    clase: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300", punto: "bg-indigo-500" },
  gestacion:  { nombre: "Gestando",            clase: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300", punto: "bg-violet-500" },
  nidal:      { nombre: "Con nidal · por parir", clase: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",  punto: "bg-amber-500" },
  lactancia:  { nombre: "Lactando",            clase: "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300",       punto: "bg-pink-500" },
  reposo:     { nombre: "En reposo",           clase: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",           punto: "bg-sky-500" },
  lista:      { nombre: "Lista para cruzar",   clase: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", punto: "bg-emerald-500" },
};

export type TipoHito = "cruza" | "palpacion" | "nidal" | "parto" | "ojos" | "salen" | "destete" | "entrega" | "lista";

export interface Hito {
  tipo: TipoHito;
  nombre: string;
  fecha: string;
  /** true si la fecha se calculó y no está registrada */
  estimada: boolean;
}

export interface CicloMadre {
  madre: Conejo;
  fase: Fase;
  cruza?: Cruza;
  padre?: Conejo;
  parto?: Parto;
  /** Fechas clave "YYYY-MM-DD" */
  cruzaISO?: string;
  nidalISO?: string;
  partoISO?: string;
  desteteISO?: string;
  entregaISO?: string;
  listaISO?: string;
  partoRegistrado: boolean;
  /** Parto que ya debió ocurrir y no está registrado */
  partoAtrasado: boolean;
  /** Cruza vieja sin parto registrado: probablemente no quedó preñada */
  cruzaSinParto?: Cruza;
  sinCrias: boolean;
  hitos: Hito[];
}

const fechaDe = (f?: string | null) => (f ? convertDMYToYMD(f) : "");

/**
 * Calcula el ciclo actual de cada madre a partir de su cruza más reciente.
 * Madres: hembras de categoría madre/reproductor y toda hembra que aparezca en una cruza.
 */
export function calcularCiclos(conejos: Conejo[], cruzas: Cruza[], gestaciones: Gestacion[], partos: Parto[], hoy: string): CicloMadre[] {
  const porId = new Map(conejos.map(c => [c.id, c]));
  const partoPorCruza = new Map(partos.map(p => [p.idCruza, p]));
  const gestPorCruza = new Map(gestaciones.map(g => [g.idCruza, g]));

  const idsMadres = new Set(
    conejos.filter(c => c.sexo === "Hembra" && (c.categoria === "madre" || c.categoria === "reproductor")).map(c => c.id),
  );
  for (const c of cruzas) if (porId.has(c.idMadre)) idsMadres.add(c.idMadre);

  // Cruzas válidas por madre, la más reciente primero
  const cruzasPorMadre = new Map<string, Cruza[]>();
  for (const c of cruzas) {
    if (c.estado === "cancelada" || !fechaDe(c.fechaCruza)) continue;
    const lista = cruzasPorMadre.get(c.idMadre) ?? [];
    lista.push(c);
    cruzasPorMadre.set(c.idMadre, lista);
  }
  for (const lista of cruzasPorMadre.values()) lista.sort((a, b) => fechaDe(b.fechaCruza).localeCompare(fechaDe(a.fechaCruza)));

  const ciclos: CicloMadre[] = [];
  for (const id of idsMadres) {
    const madre = porId.get(id)!;
    const lista = cruzasPorMadre.get(id) ?? [];
    const base: CicloMadre = { madre, fase: "sin_cruza", partoRegistrado: false, partoAtrasado: false, sinCrias: false, hitos: [] };

    // Ciclo vigente: la cruza más reciente. Si es vieja y nunca tuvo parto, la madre queda libre.
    let cruza: Cruza | undefined = lista[0];
    let cruzaSinParto: Cruza | undefined;
    if (cruza && !partoPorCruza.has(cruza.id)) {
      const gest = gestPorCruza.get(cruza.id);
      const partoEst = fechaDe(gest?.fechaEstimadaParto || cruza.fechaPartoEsperado) || sumarDias(fechaDe(cruza.fechaCruza), DIAS_PARTO);
      if (diasEntre(partoEst, hoy) > MAX_ATRASO || cruza.estado === "completada") {
        cruzaSinParto = cruza;
        // Si hubo un parto anterior, su ciclo puede seguir en curso (lactancia o reposo)
        cruza = lista.find(c => partoPorCruza.has(c.id));
      }
    }

    if (!cruza) {
      ciclos.push({ ...base, fase: cruzaSinParto ? "lista" : "sin_cruza", cruzaSinParto });
      continue;
    }

    const gest = gestPorCruza.get(cruza.id);
    const parto = partoPorCruza.get(cruza.id);
    const cruzaISO = fechaDe(cruza.fechaCruza);
    const partoReal = fechaDe(parto?.fechaParto);
    const partoReg = fechaDe(gest?.fechaEstimadaParto || cruza.fechaPartoEsperado);
    const partoISO = partoReal || partoReg || sumarDias(cruzaISO, DIAS_PARTO);
    const nidalReg = fechaDe(gest?.fechaColocarNidal);
    const nidalISO = nidalReg || sumarDias(cruzaISO, DIAS_NIDAL);
    const sinCrias = !!parto && parto.gazaposVivos === 0;
    const desteteISO = sinCrias ? partoISO : sumarDias(partoISO, DIAS_DESTETE);
    const entregaISO = sinCrias ? undefined : sumarDias(partoISO, DIAS_ENTREGA);
    const listaISO = sumarDias(desteteISO, DIAS_REPOSO);
    const est = !partoReal;

    const hitos: Hito[] = [
      { tipo: "cruza", nombre: "Cruza", fecha: cruzaISO, estimada: false },
      { tipo: "palpacion", nombre: "Palpar", fecha: sumarDias(cruzaISO, DIAS_PALPACION), estimada: true },
      { tipo: "nidal", nombre: "Poner nidal", fecha: nidalISO, estimada: !nidalReg },
      { tipo: "parto", nombre: "Parto", fecha: partoISO, estimada: est },
    ];
    if (!sinCrias) {
      hitos.push(
        { tipo: "ojos", nombre: "Abren ojos", fecha: sumarDias(partoISO, DIAS_OJOS), estimada: est },
        { tipo: "salen", nombre: "Salen del nido", fecha: sumarDias(partoISO, DIAS_SALEN_NIDO), estimada: est },
        { tipo: "destete", nombre: "Destete", fecha: desteteISO, estimada: est },
        { tipo: "entrega", nombre: "Entrega", fecha: entregaISO!, estimada: est },
      );
    }
    hitos.push({ tipo: "lista", nombre: "Lista para cruzar", fecha: listaISO, estimada: est });

    let fase: Fase;
    if (hoy < cruzaISO) fase = "programada";
    else if (!partoReal && hoy < nidalISO) fase = "gestacion";
    else if (!partoReal) fase = "nidal";
    else if (hoy < desteteISO) fase = "lactancia";
    else if (hoy < listaISO) fase = "reposo";
    else fase = "lista";

    ciclos.push({
      ...base,
      fase, cruza, padre: porId.get(cruza.idPadre), parto,
      cruzaISO, nidalISO, partoISO, desteteISO, entregaISO, listaISO,
      partoRegistrado: !!partoReal,
      partoAtrasado: !partoReal && hoy > partoISO,
      // Solo interesa avisar si la cruza fallida es posterior al ciclo mostrado
      cruzaSinParto: cruzaSinParto && fechaDe(cruzaSinParto.fechaCruza) > cruzaISO ? cruzaSinParto : undefined,
      sinCrias,
      hitos,
    });
  }

  const orden: Record<Fase, number> = { nidal: 0, lactancia: 1, gestacion: 2, programada: 3, reposo: 4, lista: 5, sin_cruza: 6 };
  return ciclos.sort((a, b) =>
    orden[a.fase] - orden[b.fase] || (a.partoISO ?? "9").localeCompare(b.partoISO ?? "9") ||
    (a.madre.nombre || a.madre.id).localeCompare(b.madre.nombre || b.madre.id));
}

export interface Camada {
  parto: Parto;
  cruza?: Cruza;
  madre?: Conejo;
  padre?: Conejo;
  nacimientoISO: string;
  desteteISO: string;
  entregaISO: string;
  /** Días de vida hoy */
  edad: number;
}

/**
 * Camadas vivas que aún no se entregan (o se entregaron hace poco),
 * ordenadas por fecha de entrega. Incluye todas las camadas, aunque la madre ya esté en otra cruza.
 */
export function calcularCamadas(conejos: Conejo[], cruzas: Cruza[], partos: Parto[], hoy: string): Camada[] {
  const porId = new Map(conejos.map(c => [c.id, c]));
  const cruzaPorId = new Map(cruzas.map(c => [c.id, c]));
  const camadas: Camada[] = [];
  for (const parto of partos) {
    const nacimientoISO = fechaDe(parto.fechaParto);
    if (!nacimientoISO || parto.gazaposVivos === 0) continue;
    const entregaISO = sumarDias(nacimientoISO, DIAS_ENTREGA);
    if (diasEntre(entregaISO, hoy) > 7) continue;
    const cruza = cruzaPorId.get(parto.idCruza);
    camadas.push({
      parto, cruza,
      madre: cruza ? porId.get(cruza.idMadre) : undefined,
      padre: cruza ? porId.get(cruza.idPadre) : undefined,
      nacimientoISO,
      desteteISO: sumarDias(nacimientoISO, DIAS_DESTETE),
      entregaISO,
      edad: diasEntre(nacimientoISO, hoy),
    });
  }
  return camadas.sort((a, b) => a.entregaISO.localeCompare(b.entregaISO));
}

/** "3 semanas y 2 días", "5 días" */
export function edadTexto(dias: number) {
  if (dias < 7) return `${dias} ${dias === 1 ? "día" : "días"}`;
  const s = Math.floor(dias / 7), r = dias % 7;
  return `${s} ${s === 1 ? "semana" : "semanas"}${r ? ` y ${r} ${r === 1 ? "día" : "días"}` : ""}`;
}

/** "sábado 7 de febrero de 2027" */
export const fechaCompleta = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d))
    .toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
