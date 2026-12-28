import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { RESERVA_MINUTOS } from '@/app/components/catalogo';

export const runtime = 'nodejs';

/** Apartados vigentes que puede tener una misma conexión a la vez. */
const MAX_POR_IP = 2;

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Configuración de Supabase no encontrada');
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

/** La IP solo se guarda como hash, para poder limitar apartados sin almacenarla. */
function hashIp(req: Request): string | null {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '';
  if (!ip) return null;
  const sal = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').slice(-16);
  return createHash('sha256').update(`${sal}:${ip}`).digest('hex').slice(0, 32);
}

/** Aviso por correo al criadero (mismas variables que los recordatorios). Si falla, la reserva sigue valiendo. */
async function avisarPorCorreo(conejoId: string, nombre: string, codigo: string, expira: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const destino = (process.env.RECORDATORIOS_EMAIL || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!apiKey || destino.length === 0) return;
  const hora = new Date(expira).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Santiago' });
  const seguro = (t: string) => t.replace(/[<>&"]/g, '');
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RECORDATORIOS_FROM || 'LorenZo Rabbit <onboarding@resend.dev>',
        to: destino,
        subject: `🐰 Nueva reserva: ${conejoId} (código ${codigo})`,
        html: `<p><b>${seguro(nombre)}</b> apartó el conejito <b>${seguro(conejoId)}</b> desde el catálogo.</p>
<p>Código de reserva: <b>${codigo}</b><br>El apartado vence a las <b>${hora}</b> si no lo confirmas en el admin.</p>`,
      }),
    });
  } catch (e) {
    console.error('No se pudo enviar el aviso de reserva:', e);
  }
}

// POST { id, nombre } → aparta el conejito. Pública: la usa el catálogo.
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const nombre = typeof body?.nombre === 'string' ? body.nombre.replace(/\s+/g, ' ').trim() : '';

    if (!id || id.length > 40) {
      return NextResponse.json({ error: 'Conejito inválido' }, { status: 400 });
    }
    if (nombre.length < 2 || nombre.length > 60) {
      return NextResponse.json({ error: 'Escribe tu nombre (2 a 60 letras)' }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc('reservar_conejo', {
      p_conejo: id,
      p_nombre: nombre,
      p_ip_hash: hashIp(req),
      p_minutos: RESERVA_MINUTOS,
      p_max_por_ip: MAX_POR_IP,
    });

    if (error) {
      if (error.message.includes('NO_DISPONIBLE')) {
        return NextResponse.json(
          { error: 'Alguien reservó este conejito hace un momento.', codigo: 'NO_DISPONIBLE' },
          { status: 409 },
        );
      }
      if (error.message.includes('LIMITE_RESERVAS')) {
        return NextResponse.json(
          { error: `Ya tienes ${MAX_POR_IP} conejitos apartados. Escríbenos por WhatsApp para coordinarlos.`, codigo: 'LIMITE' },
          { status: 429 },
        );
      }
      console.error('Error al reservar:', error);
      return NextResponse.json({ error: 'No se pudo reservar. Intenta de nuevo.' }, { status: 500 });
    }

    const fila = Array.isArray(data) ? data[0] : data;
    if (!fila?.r_codigo) {
      return NextResponse.json({ error: 'No se pudo reservar. Intenta de nuevo.' }, { status: 500 });
    }

    await avisarPorCorreo(id, nombre, fila.r_codigo, fila.r_expira);
    return NextResponse.json({ ok: true, codigo: fila.r_codigo, expira: fila.r_expira });
  } catch (e: any) {
    console.error('Error en /api/reservas:', e);
    return NextResponse.json({ error: 'No se pudo reservar. Intenta de nuevo.' }, { status: 500 });
  }
}

// DELETE { id, codigo } → el propio cliente cancela su apartado (solo quien tiene el código).
export async function DELETE(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const codigo = typeof body?.codigo === 'string' ? body.codigo.trim().toUpperCase() : '';
    if (!id || !/^[0-9A-F]{5}$/.test(codigo)) {
      return NextResponse.json({ error: 'Reserva inválida' }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    const { data: reserva, error } = await supabase
      .from('reservas')
      .select('id, expira')
      .eq('conejo_id', id)
      .eq('codigo', codigo)
      .eq('estado', 'activa')
      .maybeSingle();
    if (error) throw error;
    // Ya no está activa (vencida, confirmada o liberada por el admin): nada que cancelar
    if (!reserva) return NextResponse.json({ ok: true, cancelada: false });

    // Solo se libera si el conejito sigue con ESTE apartado (no si el admin lo
    // confirmó o lo dejó sin vencimiento mientras tanto)
    const { data: liberado, error: errorConejo } = await supabase
      .from('conejos')
      .update({ disponibilidad: 'Disponible', reservado_hasta: null })
      .eq('id', id)
      .eq('disponibilidad', 'Reservado')
      .eq('reservado_hasta', reserva.expira)
      .select('id');
    if (errorConejo) throw errorConejo;
    if (!liberado?.length) return NextResponse.json({ ok: true, cancelada: false });

    await supabase.from('reservas').update({ estado: 'liberada' }).eq('id', reserva.id);
    return NextResponse.json({ ok: true, cancelada: true });
  } catch (e: any) {
    console.error('Error al cancelar reserva:', e);
    return NextResponse.json({ error: 'No se pudo cancelar. Intenta de nuevo.' }, { status: 500 });
  }
}
