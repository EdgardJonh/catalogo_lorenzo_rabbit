import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/apiAuth';
import {
  mapConejoDBToConejo, mapCruzaDBToCruza, mapGestacionDBToGestacion, mapPartoDBToParto,
} from '@/lib/supabase';
import { calcularAlertas, calcularPrenezes, fechaCorta, type Alerta } from '@/app/admin/components/crianza';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Correo diario de recordatorios (partos y nidales de hoy y mañana).
 *
 * - Vercel Cron la llama cada día (ver vercel.json) con `Authorization: Bearer <CRON_SECRET>`.
 * - Desde el panel, un admin con sesión puede enviar una prueba con `?prueba=1`
 *   (se envía aunque no haya recordatorios).
 *
 * Variables de entorno:
 *   RESEND_API_KEY        clave de https://resend.com
 *   RECORDATORIOS_EMAIL   destinatario(s), separados por coma
 *   RECORDATORIOS_FROM    remitente (opcional; por defecto onboarding@resend.dev)
 *   CRON_SECRET           secreto que Vercel envía al cron
 */
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') || '';
  const esCron = !!cronSecret && auth === `Bearer ${cronSecret}`;
  if (!esCron) {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
  }
  const prueba = !esCron && new URL(req.url).searchParams.get('prueba') === '1';

  const apiKey = process.env.RESEND_API_KEY;
  const destino = (process.env.RECORDATORIOS_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
  const remitente = process.env.RECORDATORIOS_FROM || 'LorenZo Rabbit <onboarding@resend.dev>';
  if (!apiKey || destino.length === 0) {
    return NextResponse.json(
      { error: 'Faltan las variables RESEND_API_KEY o RECORDATORIOS_EMAIL' },
      { status: 500 },
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: 'Configuración de Supabase no encontrada' }, { status: 500 });
  }
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

  const [conejos, cruzas, gestaciones, partos] = await Promise.all([
    supabase.from('conejos').select('*'),
    supabase.from('cruzas').select('*'),
    supabase.from('gestaciones').select('*'),
    supabase.from('partos').select('*'),
  ]);
  const errorDB = conejos.error || cruzas.error || gestaciones.error || partos.error;
  if (errorDB) return NextResponse.json({ error: errorDB.message }, { status: 500 });

  // El cron corre a las 12:00 UTC: a esa hora la fecha UTC es la misma que en toda América.
  const hoy = new Date().toISOString().slice(0, 10);
  const prenezes = calcularPrenezes(
    (conejos.data || []).map(mapConejoDBToConejo),
    (cruzas.data || []).map(mapCruzaDBToCruza),
    (gestaciones.data || []).map(mapGestacionDBToGestacion),
    (partos.data || []).map(mapPartoDBToParto),
    hoy,
  );
  const alertas = calcularAlertas(prenezes, hoy);

  // Entregas con abono: atrasadas, hoy y mañana. Si la tabla aún no tiene las columnas
  // (falta supabase/add_entregas.sql) simplemente no se incluyen.
  const manana = new Date(Date.parse(`${hoy}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const { data: filasEntrega } = await supabase
    .from('reservas')
    .select('conejo_id, nombre, telefono, fecha_entrega, precio, monto_abono')
    .eq('estado', 'abonada')
    .lte('fecha_entrega', manana)
    .order('fecha_entrega', { ascending: true });
  const nombresConejo = new Map((conejos.data || []).map((c: any) => [c.id, c.nombre as string | null]));
  const entregas: Entrega[] = (filasEntrega || []).map((r: any) => ({
    conejo: nombresConejo.get(r.conejo_id) ? `${nombresConejo.get(r.conejo_id)} (${r.conejo_id})` : r.conejo_id,
    cliente: r.nombre,
    telefono: r.telefono,
    cuando: r.fecha_entrega < hoy ? 'atrasada' : r.fecha_entrega === hoy ? 'hoy' : 'mañana',
    fecha: r.fecha_entrega,
    saldo: Math.max(0, (r.precio ?? 0) - (r.monto_abono ?? 0)),
  }));

  const total = alertas.length + entregas.length;
  if (total === 0 && !prueba) {
    return NextResponse.json({ enviado: false, motivo: 'Sin recordatorios para hoy' });
  }

  const asunto = total === 0
    ? '🐰 Prueba de recordatorios — nada pendiente hoy'
    : `🐰 ${total} ${total === 1 ? 'recordatorio' : 'recordatorios'} del criadero · ${fechaCorta(hoy)}`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: remitente,
      to: destino,
      subject: asunto,
      html: htmlCorreo(alertas, hoy, new URL('/admin', req.url).toString(), entregas),
      text: total
        ? [
            ...alertas.map(a => `• ${a.mensaje} (${a.detalle})`),
            ...entregas.map(e => `• Entrega ${e.cuando}: ${e.conejo} a ${e.cliente} — cobrar ${clp(e.saldo)}`),
          ].join('\n')
        : 'Hoy no hay partos, nidales ni entregas pendientes.',
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return NextResponse.json({ error: json?.message || 'Resend rechazó el envío' }, { status: 502 });
  }
  return NextResponse.json({ enviado: true, alertas: total, id: json?.id });
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

interface Entrega {
  conejo: string;
  cliente: string;
  telefono: string | null;
  cuando: 'atrasada' | 'hoy' | 'mañana';
  fecha: string;
  saldo: number;
}

const clp = (v: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(v);

function htmlEntregas(entregas: Entrega[]) {
  if (entregas.length === 0) return '';
  const filas = entregas.map(e => {
    const color = e.cuando === 'atrasada' ? '#dc2626' : e.cuando === 'hoy' ? '#7c3aed' : '#1f2937';
    const etiqueta = e.cuando === 'atrasada' ? `Atrasada (${fechaCorta(e.fecha)})` : e.cuando === 'hoy' ? 'Hoy' : 'Mañana';
    return `
        <tr><td style="padding:6px 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ede9fe;border-radius:16px;background:#fff">
            <tr><td style="padding:12px">
              <div style="font-size:15px;font-weight:700;color:${color}">🚚 ${esc(etiqueta)}: ${esc(e.conejo)}</div>
              <div style="font-size:12px;color:#6b7280;margin-top:2px">${esc(e.cliente)}${e.telefono ? ` · ${esc(e.telefono)}` : ''} · cobrar <b>${esc(clp(e.saldo))}</b></div>
            </td></tr>
          </table>
        </td></tr>`;
  }).join('');
  return `<tr><td style="padding:16px 0 4px;font-size:13px;font-weight:700;color:#4c1d95">Entregas</td></tr>${filas}`;
}

function htmlCorreo(alertas: Alerta[], hoy: string, urlPanel: string, entregas: Entrega[] = []) {
  const filas = alertas.length
    ? alertas.map(a => {
        const color = a.tipo === 'parto' ? '#e11d48' : '#d97706';
        const fondo = a.tipo === 'parto' ? '#fff1f2' : '#fffbeb';
        const foto = a.madre?.fotoPrincipal
          ? `<img src="${esc(a.madre.fotoPrincipal)}" width="48" height="48" alt="" style="border-radius:12px;object-fit:cover;display:block">`
          : `<div style="width:48px;height:48px;border-radius:12px;background:${fondo};text-align:center;line-height:48px;font-size:22px">${a.tipo === 'parto' ? '🐣' : '🏠'}</div>`;
        return `
        <tr><td style="padding:6px 0">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ede9fe;border-radius:16px;background:#fff">
            <tr>
              <td width="64" style="padding:12px 0 12px 12px;vertical-align:middle">${foto}</td>
              <td style="padding:12px;vertical-align:middle">
                <div style="font-size:15px;font-weight:700;color:${a.urgente ? color : '#1f2937'}">${a.tipo === 'parto' ? '🐣' : '🏠'} ${esc(a.mensaje)}</div>
                <div style="font-size:12px;color:#6b7280;margin-top:2px">${esc(a.detalle)}</div>
              </td>
            </tr>
          </table>
        </td></tr>`;
      }).join('')
    : entregas.length
      ? ''
      : `<tr><td style="padding:24px;text-align:center;color:#6b7280;font-size:14px">🎉 Hoy no hay partos, nidales ni entregas pendientes.</td></tr>`;

  return `<!DOCTYPE html><html><body style="margin:0;background:#f5f3ff;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
      <tr><td style="background:linear-gradient(135deg,#8b5cf6,#d946ef);background-color:#8b5cf6;border-radius:24px;padding:24px;color:#fff">
        <div style="font-size:13px;opacity:.85;text-transform:capitalize">${esc(fechaCorta(hoy))}</div>
        <div style="font-size:22px;font-weight:700;margin-top:4px">Recordatorios del criadero</div>
        <div style="font-size:13px;opacity:.85;margin-top:4px">Partos, nidales y entregas de hoy y mañana</div>
      </td></tr>
      <tr><td style="padding-top:12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas}${htmlEntregas(entregas)}</table></td></tr>
      <tr><td align="center" style="padding:20px 0 8px">
        <a href="${esc(urlPanel)}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px">Abrir el panel</a>
      </td></tr>
      <tr><td align="center" style="font-size:11px;color:#9ca3af;padding-top:8px">LorenZo Rabbit · correo automático diario</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}
