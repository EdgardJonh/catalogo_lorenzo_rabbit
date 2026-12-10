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

  if (alertas.length === 0 && !prueba) {
    return NextResponse.json({ enviado: false, motivo: 'Sin recordatorios para hoy' });
  }

  const asunto = alertas.length === 0
    ? '🐰 Prueba de recordatorios — nada pendiente hoy'
    : `🐰 ${alertas.length} ${alertas.length === 1 ? 'recordatorio' : 'recordatorios'} del criadero · ${fechaCorta(hoy)}`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: remitente,
      to: destino,
      subject: asunto,
      html: htmlCorreo(alertas, hoy, new URL('/admin', req.url).toString()),
      text: alertas.length
        ? alertas.map(a => `• ${a.mensaje} (${a.detalle})`).join('\n')
        : 'Hoy no hay partos ni nidales pendientes.',
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return NextResponse.json({ error: json?.message || 'Resend rechazó el envío' }, { status: 502 });
  }
  return NextResponse.json({ enviado: true, alertas: alertas.length, id: json?.id });
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function htmlCorreo(alertas: Alerta[], hoy: string, urlPanel: string) {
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
    : `<tr><td style="padding:24px;text-align:center;color:#6b7280;font-size:14px">🎉 Hoy no hay partos ni nidales pendientes.</td></tr>`;

  return `<!DOCTYPE html><html><body style="margin:0;background:#f5f3ff;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
      <tr><td style="background:linear-gradient(135deg,#8b5cf6,#d946ef);background-color:#8b5cf6;border-radius:24px;padding:24px;color:#fff">
        <div style="font-size:13px;opacity:.85;text-transform:capitalize">${esc(fechaCorta(hoy))}</div>
        <div style="font-size:22px;font-weight:700;margin-top:4px">Recordatorios del criadero</div>
        <div style="font-size:13px;opacity:.85;margin-top:4px">Partos y nidales de hoy y mañana</div>
      </td></tr>
      <tr><td style="padding-top:12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filas}</table></td></tr>
      <tr><td align="center" style="padding:20px 0 8px">
        <a href="${esc(urlPanel)}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px">Abrir el panel</a>
      </td></tr>
      <tr><td align="center" style="font-size:11px;color:#9ca3af;padding-top:8px">LorenZo Rabbit · correo automático diario</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}
