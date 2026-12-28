import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/apiAuth';

export const runtime = 'nodejs';

function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuración de Supabase no encontrada');
  }

  return createClient(supabaseUrl, serviceRoleKey);
}

function toISODateFromDMY(dmy: string): string {
  if (!dmy) return dmy;
  const norm = dmy.replace(/\//g, '-');
  // Si ya viene en ISO, devolver igual
  if (/^\d{4}-\d{2}-\d{2}$/.test(norm)) return norm;
  const [dd, mm, yyyy] = norm.split('-');
  if (!dd || !mm || !yyyy) return dmy;
  return `${yyyy}-${mm}-${dd}`;
}

export async function GET(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(req.url);

    if (searchParams.get('nextId') === 'true') {
      const { data: ids } = await supabase.from('conejos').select('id');
      const nums = (ids || [])
        .map((r: any) => parseInt(String(r.id).replace(/^C/i, ''), 10))
        .filter((n: number) => !isNaN(n) && n < 1000);
      const next = nums.length > 0 ? Math.max(...nums) + 1 : 1;
      return NextResponse.json({ nextId: `C${next}` });
    }

    return NextResponse.json({ error: 'Parámetro no soportado' }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}

const ESTADOS = ['Disponible', 'Reservado', 'no Disponible'];

/**
 * Al cambiar la disponibilidad desde la lista del admin se cierran las reservas abiertas:
 * - "Disponible"    → apartado liberado; reserva con abono cancelada (el conejito vuelve a venta)
 * - "no Disponible" → apartado confirmado; una reserva con abono sigue esperando su entrega
 * - "Reservado"     → reserva manual: no cambia nada
 * Las etapas abono → entrega se registran en /api/entregas.
 */
async function cerrarReservas(supabase: ReturnType<typeof getSupabaseClient>, id: string, disponibilidad: string) {
  if (disponibilidad === 'Reservado') return;
  const cambios = disponibilidad === 'Disponible'
    ? [
        supabase.from('reservas').update({ estado: 'liberada' }).eq('conejo_id', id).eq('estado', 'activa'),
        supabase.from('reservas').update({ estado: 'cancelada', cancelado_en: new Date().toISOString() })
          .eq('conejo_id', id).eq('estado', 'abonada'),
      ]
    : [supabase.from('reservas').update({ estado: 'confirmada' }).eq('conejo_id', id).eq('estado', 'activa')];
  for (const { error } of await Promise.all(cambios)) {
    if (error) console.error('No se pudieron cerrar las reservas de', id, error.message);
  }
}

export async function POST(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const supabase = getSupabaseClient();
    const body = await req.json();

    const fechaISO = toISODateFromDMY(body.fechaNacimiento);
    // Conejito nuevo (sin original) o disponibilidad cambiada en el formulario
    const cambiaDisponibilidad =
      body.disponibilidadOriginal === undefined || body.disponibilidad !== body.disponibilidadOriginal;

    const porcentajeDescuento = body.porcentaje_descuento ?? (body.tieneDescuento ? 30 : 0);
    const tieneDescuento = porcentajeDescuento > 0;

    const payload = {
      id: body.id,
      nombre: body.nombre || null,
      raza: body.raza,
      sexo: body.sexo,
      precio: body.precio,
      tiene_descuento: tieneDescuento,
      porcentaje_descuento: porcentajeDescuento,
      fecha_nacimiento: fechaISO,
      // Si el formulario no cambió la disponibilidad no se toca: un cliente pudo
      // reservar mientras el admin editaba y no hay que pisar esa reserva.
      ...(cambiaDisponibilidad
        ? {
            disponibilidad: body.disponibilidad,
            // Fuera de "Reservado" no queda apartado; si sigue reservado se conserva su vencimiento
            ...(body.disponibilidad !== 'Reservado' ? { reservado_hasta: null } : {}),
          }
        : {}),
      foto_principal: body.fotoPrincipal,
      fotos_adicionales: body.fotosAdicionales || [],
      reproductor: body.reproductor,
      categoria: body.categoria || 'ventas',
      visible: body.visible !== undefined ? body.visible : true, // Default true
      id_cruza: body.idCruza || null,
    };

    if (!ESTADOS.includes(body.disponibilidad)) {
      return NextResponse.json({ error: 'disponibilidad inválida' }, { status: 400 });
    }

    const { error } = await supabase.from('conejos').upsert(payload, { onConflict: 'id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (cambiaDisponibilidad) await cerrarReservas(supabase, body.id, body.disponibilidad);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const supabase = getSupabaseClient();
    const body = await req.json();
    const { id, visible, disponibilidad } = body;

    if (!id) {
      return NextResponse.json({ error: 'id requerido' }, { status: 400 });
    }

    const patch: Record<string, boolean | string | null> = {};
    if (visible !== undefined) patch.visible = visible;
    if (disponibilidad !== undefined) {
      if (!ESTADOS.includes(disponibilidad)) {
        return NextResponse.json({ error: 'disponibilidad inválida' }, { status: 400 });
      }
      patch.disponibilidad = disponibilidad;
      // El admin decide: sin vencimiento automático
      patch.reservado_hasta = null;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: 'Se requiere visible y/o disponibilidad' },
        { status: 400 }
      );
    }

    const { error } = await supabase.from('conejos').update(patch).eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (disponibilidad !== undefined) await cerrarReservas(supabase, id, disponibilidad);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 });

    const { error } = await supabase.from('conejos').delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}



