/**
 * Cálculos de crianza (preñeces en curso y recordatorios).
 * Sin dependencias de UI: lo usan el panel y la ruta del correo diario.
 */
import type { Conejo, Cruza, Gestacion, Parto } from "@/lib/supabase";

/** "DD-MM-YYYY" o "YYYY-MM-DD" → "YYYY-MM-DD" */
export const convertDMYToYMD = (fecha: string): string => {
  if (!fecha) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) return fecha.slice(0, 10);
  const p = fecha.split("-");
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : fecha;
};

/** Suma días a una fecha "YYYY-MM-DD" */
export const sumarDias = (iso: string, dias: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + dias));
  return f.toISOString().slice(0, 10);
};

export const DIAS_NIDAL = 28;
export const DIAS_PARTO = 31;
/** Ventana de días hacia adelante para partos y nidales */
export const VENTANA = 7;
/** Un parto estimado con más de estos días de atraso sin registrar se considera dato viejo */
export const MAX_ATRASO = 15;

/** Fecha de hoy "YYYY-MM-DD" en hora local */
export const hoyISO = () => {
  const f = new Date();
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};

/** Días entre dos fechas "YYYY-MM-DD" (b - a) */
export const diasEntre = (a: string, b: string) => {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
export const fechaCorta = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MESES[m - 1]}`;
};

/** "Hoy", "Mañana", "En 3 días", "Hace 2 días" */
export const relativo = (dias: number) =>
  dias === 0 ? "Hoy" : dias === 1 ? "Mañana" : dias > 0 ? `En ${dias} días` : dias === -1 ? "Ayer" : `Hace ${-dias} días`;

export interface Prenez {
  cruza: Cruza;
  madre?: Conejo;
  padre?: Conejo;
  diasGestacion: number;
  partoISO: string;
  partoEstimado: boolean;
  nidalISO: string;
  nidalEstimado: boolean;
}

/**
 * Preñeces en curso: cruzas sin parto, ni canceladas ni completadas,
 * que tienen gestación registrada o están "en proceso".
 */
export function calcularPrenezes(conejos: Conejo[], cruzas: Cruza[], gestaciones: Gestacion[], partos: Parto[], hoy: string): Prenez[] {
  const porId = new Map(conejos.map(c => [c.id, c]));
  const conParto = new Set(partos.map(p => p.idCruza));
  const gestPorCruza = new Map(gestaciones.map(g => [g.idCruza, g]));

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
  return prenezes;
}

export type TipoAlerta = "parto" | "nidal";

export interface Alerta {
  /** Identificador estable para poder marcarla como vista */
  id: string;
  tipo: TipoAlerta;
  urgente: boolean;
  mensaje: string;
  detalle: string;
  madre?: Conejo;
  /** Para ordenar: días hasta el evento (negativo si ya pasó) */
  dias: number;
}

const nombreMadre = (p: Prenez) => p.madre?.nombre || p.cruza.idMadre;

/**
 * Alertas de hoy y mañana:
 * - Parto: atrasado, hoy o mañana. Se vuelve a avisar cada día hasta registrar el parto.
 * - Nidal: hoy, mañana o pendiente (fecha pasada y el parto aún no llega).
 *   Al marcarla como hecha deja de avisar para esa fecha.
 */
export function calcularAlertas(prenezes: Prenez[], hoy: string): Alerta[] {
  const alertas: Alerta[] = [];
  for (const p of prenezes) {
    const n = nombreMadre(p);
    const sub = `Cruza ${p.cruza.id}${p.padre?.nombre ? ` · ♂ ${p.padre.nombre}` : ""}`;

    const dp = diasEntre(hoy, p.partoISO);
    if (dp <= 1) {
      alertas.push({
        id: `parto-${p.cruza.id}-${hoy}`,
        tipo: "parto",
        urgente: dp <= 0,
        mensaje:
          dp < 0 ? `El parto de ${n} está atrasado ${-dp} ${dp === -1 ? "día" : "días"}`
          : dp === 0 ? `Parto esperado de ${n} hoy`
          : `Mañana se espera el parto de ${n}`,
        detalle: dp < 0 ? `${sub} · Registra el parto cuando ocurra` : sub,
        madre: p.madre,
        dias: dp,
      });
    }

    const dn = diasEntre(hoy, p.nidalISO);
    if (dn <= 1 && dp >= 0) {
      alertas.push({
        id: `nidal-${p.cruza.id}-${p.nidalISO}`,
        tipo: "nidal",
        urgente: dn <= 0,
        mensaje:
          dn < 0 ? `El nidal de ${n} debió colocarse ${relativo(dn).toLowerCase()}`
          : dn === 0 ? `Hoy toca colocar el nidal a ${n}`
          : `Mañana toca colocar el nidal a ${n}`,
        detalle: `${sub} · Parto ${fechaCorta(p.partoISO)}`,
        madre: p.madre,
        dias: dn,
      });
    }
  }
  return alertas.sort((a, b) => a.dias - b.dias || (a.tipo === "parto" ? -1 : 1));
}
