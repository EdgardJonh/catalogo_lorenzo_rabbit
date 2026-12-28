"use client";
/**
 * Reservas hechas desde este navegador. Permiten que, al volver de WhatsApp,
 * el cliente vea su apartado en la tarjeta (código, reenviar o cancelar) en vez
 * de quedar en la pantalla del código o poder reservar dos veces el mismo conejito.
 */
import { useEffect, useState } from "react";

/** enviadoEn: última vez que se abrió WhatsApp con el código (ISO). */
export type MiReserva = { codigo: string; nombre: string; expira: string; enviadoEn?: string };

const CLAVE = "lorenzo-mis-reservas";
const EVENTO = "lorenzo-mis-reservas";

function leerTodas(): Record<string, MiReserva> {
  try {
    const todas = JSON.parse(localStorage.getItem(CLAVE) || "{}") as Record<string, MiReserva>;
    // Las vencidas se descartan
    const ahora = Date.now();
    return Object.fromEntries(Object.entries(todas).filter(([, r]) => new Date(r.expira).getTime() > ahora));
  } catch {
    return {};
  }
}

function escribir(todas: Record<string, MiReserva>) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(todas));
  } catch {
    // Sin localStorage (modo privado): la reserva igual queda hecha en el servidor
  }
  window.dispatchEvent(new Event(EVENTO));
}

/** Evento con { id, disponibilidad, reservadoHasta }: el catálogo refleja el cambio sin esperar al tiempo real. */
export const EVENTO_RESERVADO = "lorenzo-conejo-reservado";

export function guardarMiReserva(id: string, reserva: MiReserva) {
  escribir({ ...leerTodas(), [id]: reserva });
  window.dispatchEvent(new CustomEvent(EVENTO_RESERVADO, { detail: { id, disponibilidad: "Reservado", reservadoHasta: reserva.expira } }));
}

/** Anota que el cliente abrió WhatsApp con su código (limita los reenvíos). */
export function marcarEnviado(id: string) {
  const todas = leerTodas();
  if (!todas[id]) return;
  todas[id] = { ...todas[id], enviadoEn: new Date().toISOString() };
  escribir(todas);
}

export function quitarMiReserva(id: string) {
  const todas = leerTodas();
  if (!(id in todas)) return;
  delete todas[id];
  escribir(todas);
}

/** Libera en el servidor un apartado propio y lo olvida en este navegador. */
export async function cancelarMiReserva(id: string, codigo: string) {
  const res = await fetch("/api/reservas", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, codigo }),
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.error || "No se pudo cancelar la reserva");
  }
  const { cancelada } = await res.json().catch(() => ({ cancelada: false }));
  quitarMiReserva(id);
  if (cancelada) {
    window.dispatchEvent(new CustomEvent(EVENTO_RESERVADO, { detail: { id, disponibilidad: "Disponible", reservadoHasta: null } }));
  }
}

/** Reserva propia de un conejito (se actualiza entre tarjetas y pestañas). */
export function useMiReserva(id: string): MiReserva | null {
  const [reserva, setReserva] = useState<MiReserva | null>(null);

  useEffect(() => {
    const sync = () => setReserva(leerTodas()[id] ?? null);
    sync();
    window.addEventListener(EVENTO, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENTO, sync);
      window.removeEventListener("storage", sync);
    };
  }, [id]);

  return reserva;
}
