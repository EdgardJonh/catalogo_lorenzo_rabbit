import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'crypto';
import { requireAdmin } from '@/lib/apiAuth';

export const runtime = 'nodejs';

/**
 * Etapas de la venta después del apartado. Requiere sesión de admin.
 * POST { accion, ... }:
 *   abonar     → recibió el abono: queda reservado sin vencimiento hasta la fecha de entrega
 *   entregar   → pagó el resto y se llevó el conejito: pasa a "no Disponible"
 *   reagendar  → cambia la fecha de entrega acordada
 *   cancelar   → no pagó o se arrepintió: el conejito vuelve a estar disponible
 */

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Configuración de Supabase no encontrada');
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

type Supa = ReturnType<typeof getSupabaseClient>;

class ErrorVenta extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const notas = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 500) : '');
const entero = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};
const DESTINOS_ABONO = ['devuelto', 'credito', 'no_se_devuelve', 'sin_abono'];

async function reservaPorId(supabase: Supa, id: unknown, estados: string[]) {
  const reservaId = entero(id);
  if (!reservaId) throw new ErrorVenta('Reserva inválida');
  const { data, error } = await supabase.from('reservas').select('*').eq('id', reservaId).maybeSingle();
  if (error) throw error;
  if (!data) throw new ErrorVenta('La reserva no existe', 404);
  if (!estados.includes(data.estado)) throw new ErrorVenta('La reserva ya cambió de estado. Actualiza la lista.', 409);
  return data;
}

async function abonar(supabase: Supa, body: any) {
  const conejoId = texto(body.conejoId, 40);
  const nombre = texto(body.nombre, 60);
  const telefono = texto(body.telefono, 30);
  const precio = entero(body.precio);
  const montoAbono = entero(body.montoAbono);
  const fechaAbono = texto(body.fechaAbono, 10);
  const fechaEntrega = texto(body.fechaEntrega, 10);

  if (!conejoId) throw new ErrorVenta('Falta el conejito');
  if (nombre.length < 2) throw new ErrorVenta('Escribe el nombre del cliente');
  if (!precio) throw new ErrorVenta('Escribe el precio acordado');
  if (montoAbono === null || montoAbono > precio) throw new ErrorVenta('El abono debe estar entre $0 y el precio');
  if (!FECHA.test(fechaAbono)) throw new ErrorVenta('Fecha del abono inválida');
  if (!FECHA.test(fechaEntrega)) throw new ErrorVenta('Fecha de entrega inválida');

  const datos = {
    nombre, telefono: telefono || null, precio, monto_abono: montoAbono,
    fecha_abono: fechaAbono, fecha_entrega: fechaEntrega, notas: notas(body.notas) || null,
    estado: 'abonada', expira: null,
  };

  // Abono de un apartado existente (desde el catálogo)
  if (body.reservaId !== undefined && body.reservaId !== null) {
    const reserva = await reservaPorId(supabase, body.reservaId, ['activa']);
    if (reserva.conejo_id !== conejoId) throw new ErrorVenta('La reserva es de otro conejito');
    const { data: tomado, error } = await supabase
      .from('conejos').update({ disponibilidad: 'Reservado', reservado_hasta: null })
      .eq('id', conejoId).neq('disponibilidad', 'no Disponible').select('id');
    if (error) throw error;
    if (!tomado?.length) throw new ErrorVenta('Este conejito ya figura como vendido', 409);
    const { error: e2 } = await supabase.from('reservas').update(datos).eq('id', reserva.id);
    if (e2) throw e2;
    return;
  }

  // Venta registrada a mano (WhatsApp directo o en persona): no debe pisar otra reserva
  const { data: abiertas, error } = await supabase
    .from('reservas').select('id, nombre, estado, expira')
    .eq('conejo_id', conejoId).in('estado', ['activa', 'abonada']);
  if (error) throw error;
  const ahora = Date.now();
  const vigente = (abiertas || []).find((r) => r.estado === 'abonada' || (r.expira && new Date(r.expira).getTime() > ahora));
  if (vigente) {
    throw new ErrorVenta(`Este conejito ya tiene una reserva de ${vigente.nombre}. Regístrala desde esa reserva.`, 409);
  }

  // Solo se toma si sigue libre: disponible, apartado vencido o reservado a mano sin datos
  const ahoraISO = new Date().toISOString();
  const { data: tomado, error: e2 } = await supabase
    .from('conejos').update({ disponibilidad: 'Reservado', reservado_hasta: null })
    .eq('id', conejoId)
    .neq('disponibilidad', 'no Disponible')
    .or(`disponibilidad.eq.Disponible,reservado_hasta.is.null,reservado_hasta.lt."${ahoraISO}"`)
    .select('id');
  if (e2) throw e2;
  if (!tomado?.length) {
    throw new ErrorVenta('Alguien acaba de apartar este conejito desde el catálogo. Actualiza la lista.', 409);
  }

  // Apartados vencidos que quedaban abiertos
  const vencidas = (abiertas || []).filter((r) => r.estado === 'activa').map((r) => r.id);
  if (vencidas.length) await supabase.from('reservas').update({ estado: 'vencida' }).in('id', vencidas);

  const codigo = randomBytes(3).toString('hex').slice(0, 5).toUpperCase();
  const { error: e3 } = await supabase.from('reservas').insert({ ...datos, conejo_id: conejoId, codigo });
  if (e3) throw e3;
}

async function entregar(supabase: Supa, body: any) {
  const reserva = await reservaPorId(supabase, body.reservaId, ['activa', 'abonada']);
  const saldo = entero(body.montoSaldo);
  if (saldo === null) throw new ErrorVenta('Monto del saldo inválido');

  const hoy = new Date().toISOString().slice(0, 10);
  const { error } = await supabase.from('reservas').update({
    estado: 'entregada',
    entregado_en: new Date().toISOString(),
    monto_saldo_pagado: saldo,
    // Venta del mismo día sin abono previo
    fecha_abono: reserva.fecha_abono ?? hoy,
    monto_abono: reserva.monto_abono ?? 0,
    fecha_entrega: reserva.fecha_entrega ?? hoy,
    expira: null,
    notas: notas(body.notas) || reserva.notas,
  }).eq('id', reserva.id);
  if (error) throw error;

  const { error: e2 } = await supabase
    .from('conejos').update({ disponibilidad: 'no Disponible', reservado_hasta: null }).eq('id', reserva.conejo_id);
  if (e2) throw e2;
}

async function reagendar(supabase: Supa, body: any) {
  const reserva = await reservaPorId(supabase, body.reservaId, ['abonada']);
  const fechaEntrega = texto(body.fechaEntrega, 10);
  if (!FECHA.test(fechaEntrega)) throw new ErrorVenta('Fecha de entrega inválida');
  const { error } = await supabase.from('reservas').update({
    fecha_entrega: fechaEntrega,
    notas: body.notas !== undefined ? notas(body.notas) || null : reserva.notas,
  }).eq('id', reserva.id);
  if (error) throw error;
}

async function cancelar(supabase: Supa, body: any) {
  const reserva = await reservaPorId(supabase, body.reservaId, ['activa', 'abonada']);
  const destino = texto(body.abonoDestino, 20);
  if (reserva.estado === 'abonada' && !DESTINOS_ABONO.includes(destino)) {
    throw new ErrorVenta('Indica qué pasa con el abono');
  }
  const { error } = await supabase.from('reservas').update({
    estado: 'cancelada',
    cancelado_en: new Date().toISOString(),
    abono_destino: reserva.estado === 'abonada' ? destino : null,
    notas: notas(body.notas) || reserva.notas,
  }).eq('id', reserva.id);
  if (error) throw error;

  // Vuelve a estar disponible (salvo que ya figure como vendido)
  const { error: e2 } = await supabase
    .from('conejos').update({ disponibilidad: 'Disponible', reservado_hasta: null })
    .eq('id', reserva.conejo_id).eq('disponibilidad', 'Reservado');
  if (e2) throw e2;
}

const ACCIONES: Record<string, (s: Supa, b: any) => Promise<void>> = { abonar, entregar, reagendar, cancelar };

export async function POST(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const body = await req.json().catch(() => ({}));
    const accion = ACCIONES[body?.accion];
    if (!accion) return NextResponse.json({ error: 'Acción no soportada' }, { status: 400 });
    await accion(getSupabaseClient(), body);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (e instanceof ErrorVenta) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('Error en /api/entregas:', e);
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}
