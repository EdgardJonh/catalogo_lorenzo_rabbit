/** Tipos y utilidades de las etapas de venta: apartado → abonado → entregado. */
import type { Conejo } from "../../../lib/supabase";
import { adminFetch } from "@/lib/adminFetch";
import { DIAS_ENTREGA } from "./ciclo";
import { convertDMYToYMD, sumarDias } from "./formDesign";

export type EstadoReserva = "activa" | "abonada" | "entregada" | "cancelada" | "liberada" | "vencida" | "confirmada";

export interface ReservaVenta {
  id: number;
  conejo_id: string;
  codigo: string;
  nombre: string;
  telefono: string | null;
  estado: EstadoReserva;
  expira: string | null;
  created_at: string;
  precio: number | null;
  monto_abono: number | null;
  fecha_abono: string | null;
  fecha_entrega: string | null;
  monto_saldo_pagado: number | null;
  entregado_en: string | null;
  cancelado_en: string | null;
  abono_destino: string | null;
  notas: string | null;
}

export const DESTINOS_ABONO = [
  { value: "devuelto", label: "Se devolvió" },
  { value: "credito", label: "Queda como crédito" },
  { value: "no_se_devuelve", label: "No se devuelve" },
] as const;

export const textoDestino = (v: string | null) =>
  DESTINOS_ABONO.find((d) => d.value === v)?.label ?? (v === "sin_abono" ? "Sin abono" : "—");

export const formatoCLP = (v: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

/** Precio con descuento, como lo ve el cliente en el catálogo */
export const precioDe = (c: Conejo) =>
  Math.round(c.precio * (1 - (c.tieneDescuento ? (c.porcentajeDescuento ?? 30) : 0) / 100));

/** Lo que falta por cobrar */
export const saldoDe = (r: ReservaVenta) => Math.max(0, (r.precio ?? 0) - (r.monto_abono ?? 0));

/** Primer día en que el conejito tiene edad para irse a su nuevo hogar (YYYY-MM-DD), si se sabe */
export function fechaMinimaEntrega(c?: Conejo): string | null {
  const nac = c?.fechaNacimiento ? convertDMYToYMD(c.fechaNacimiento) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(nac) ? sumarDias(nac, DIAS_ENTREGA) : null;
}

/** Enlace de WhatsApp para un teléfono chileno escrito de cualquier forma */
export function enlaceWhatsapp(telefono: string | null): string | null {
  const d = (telefono || "").replace(/\D/g, "");
  if (d.length < 8) return null;
  const numero = d.startsWith("56") ? d : d.length === 9 ? `56${d}` : d.length === 8 ? `569${d}` : d;
  return `https://wa.me/${numero}`;
}

/** Llama a /api/entregas y lanza un error con el mensaje del servidor */
export async function accionVenta(accion: string, datos: Record<string, unknown>) {
  const res = await adminFetch("/api/entregas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion, ...datos }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || "No se pudo guardar");
}

export const COLUMNAS_RESERVA =
  "id, conejo_id, codigo, nombre, telefono, estado, expira, created_at, precio, monto_abono, fecha_abono, fecha_entrega, monto_saldo_pagado, entregado_en, cancelado_en, abono_destino, notas";
