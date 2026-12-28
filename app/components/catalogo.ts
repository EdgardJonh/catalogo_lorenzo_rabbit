/** Datos y utilidades compartidas por el catálogo público. */

export interface ConejoCatalogo {
  id: string;
  nombre?: string;
  raza: string;
  sexo: string;
  precio: number;
  tieneDescuento: boolean;
  porcentajeDescuento?: number;
  fechaNacimiento: string;
  disponibilidad: string;
  fotoPrincipal: string;
  fotosAdicionales: string[];
  reproductor: boolean;
  idCruza?: string | null;
  reservadoHasta?: string | null;
}

export const WHATSAPP_NUMERO = "56962702742";
export const SITIO_WEB = "https://criaderolorenzo.cl/";

/** Punto de entrega gratis: 40°33'38.8"S 73°12'03.8"W (Ruta U-40, camino a Maicolpué km 4) */
export const MAPA_PUNTO_ENTREGA = "https://www.google.com/maps/search/?api=1&query=-40.560778,-73.201056";

export const urlWhatsapp = (mensaje: string) =>
  `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`;

export const formatoCLP = (valor: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(valor);

/** Minutos que dura el apartado que hace un cliente desde el catálogo. */
export const RESERVA_MINUTOS: number = 120;

/**
 * "Reservado" vigente: apartado en línea que aún no vence, o reserva manual del
 * admin (sin fecha de término). Un apartado vencido vuelve a contar como disponible.
 */
export const reservaVigente = (c: Pick<ConejoCatalogo, "disponibilidad" | "reservadoHasta">, ahora = Date.now()) =>
  c.disponibilidad === "Reservado" && (!c.reservadoHasta || new Date(c.reservadoHasta).getTime() > ahora);

export const estaDisponible = (c: Pick<ConejoCatalogo, "disponibilidad" | "reservadoHasta">, ahora = Date.now()) =>
  c.disponibilidad === "Disponible" || (c.disponibilidad === "Reservado" && !reservaVigente(c, ahora));

export type EstadoConejo = "disponible" | "reservado" | "no-disponible";

export const estadoConejo = (c: Pick<ConejoCatalogo, "disponibilidad" | "reservadoHasta">, ahora = Date.now()): EstadoConejo =>
  estaDisponible(c, ahora) ? "disponible" : reservaVigente(c, ahora) ? "reservado" : "no-disponible";

/** Porcentaje de descuento aplicado (0 si no tiene). */
export const descuentoDe = (c: ConejoCatalogo) =>
  c.tieneDescuento ? (c.porcentajeDescuento ?? 30) : 0;

export const precioFinal = (c: ConejoCatalogo) =>
  Math.round(c.precio * (1 - descuentoDe(c) / 100));

/** "DD-MM-YYYY" → Date (medianoche local), o null si no es válida. */
export function parseFecha(fecha: string): Date | null {
  const partes = (fecha || "").split("-").map(n => parseInt(n, 10));
  if (partes.length !== 3 || partes.some(isNaN)) return null;
  const [dia, mes, anio] = partes;
  const f = new Date(anio, mes - 1, dia);
  if (f.getDate() !== dia || f.getMonth() !== mes - 1 || f.getFullYear() !== anio) return null;
  return f;
}

/** Edad legible a partir de "DD-MM-YYYY": "3 semanas", "2 meses", "1 año y 3 meses". */
export function textoEdad(fecha: string): string | null {
  const nac = parseFecha(fecha);
  if (!nac) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (nac > hoy) return null;
  let meses = (hoy.getFullYear() - nac.getFullYear()) * 12 + (hoy.getMonth() - nac.getMonth());
  if (hoy.getDate() < nac.getDate()) meses--;
  if (meses < 1) {
    const semanas = Math.floor((hoy.getTime() - nac.getTime()) / (7 * 86_400_000));
    return semanas <= 1 ? "1 semana" : `${semanas} semanas`;
  }
  if (meses < 12) return meses === 1 ? "1 mes" : `${meses} meses`;
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = anios === 1 ? "1 año" : `${anios} años`;
  return resto ? `${a} y ${resto} ${resto === 1 ? "mes" : "meses"}` : a;
}

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** "2027-01-16" → "Sábado 16 de enero" */
export function fechaConDia(iso: string): string | null {
  const larga = fechaLarga(iso);
  if (!larga) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const dia = DIAS_SEMANA[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${larga} de ${y}`;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-12-15" → "15 de diciembre" (sin depender de la zona horaria). */
export function fechaLarga(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return null;
  const mes = Number(m[2]) - 1;
  if (mes < 0 || mes > 11) return null;
  return `${Number(m[3])} de ${MESES[mes]}`;
}

/**
 * true si la imagen debe cargarse tal cual (sin optimizar).
 * Next.js solo optimiza (redimensiona y pasa a WebP/AVIF) las fotos locales y las del
 * Storage de Supabase (ver images.remotePatterns en next.config.ts); las demás se cargan
 * sin optimizar para no romper la página.
 */
export const sinOptimizar = (src: string) =>
  !(src.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src));
