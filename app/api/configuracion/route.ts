import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/apiAuth';
import {
  CLAVE_HERO, CLAVE_POPUP, normalizarHero, normalizarPopup,
} from '@/app/admin/components/landing';

export const runtime = 'nodejs';

const CLAVES_PERMITIDAS = ['fecha_proxima_camada', 'politica_abono', CLAVE_HERO, CLAVE_POPUP];

function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuración de Supabase no encontrada');
  }

  return createClient(supabaseUrl, serviceRoleKey);
}

/** Valida el valor según la clave. Devuelve el texto a guardar o un mensaje de error. */
function prepararValor(clave: string, valor: unknown): { valor: string | null } | { error: string } {
  if (valor === null || valor === undefined || valor === '') return { valor: null };

  if (clave === 'fecha_proxima_camada') {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      return { error: 'Fecha inválida (YYYY-MM-DD)' };
    }
    return { valor };
  }

  if (clave === 'politica_abono') {
    if (typeof valor !== 'string') return { error: 'Texto inválido' };
    const limpio = valor.trim().slice(0, 500);
    return { valor: limpio || null };
  }

  // Contenido de la landing: se recibe como objeto/arreglo y se guarda como JSON limpio
  const limpio = clave === CLAVE_HERO ? normalizarHero(valor) : normalizarPopup(valor);
  if (!limpio) {
    return { error: clave === CLAVE_HERO ? 'El hero necesita al menos una imagen' : 'Contenido del popup inválido' };
  }
  return { valor: JSON.stringify(limpio) };
}

// GET: obtener toda la configuración como objeto { clave: valor }
export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from('configuracion').select('clave, valor');
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const config = Object.fromEntries((data || []).map((r) => [r.clave, r.valor]));
    return NextResponse.json(config);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}

// PUT: guardar un valor { clave, valor }. Requiere sesión de admin (Bearer token).
export async function PUT(req: Request) {
  try {
    const unauthorized = await requireAdmin(req);
    if (unauthorized) return unauthorized;
    const supabase = getSupabaseClient();

    const body = await req.json();
    const { clave } = body ?? {};

    if (!CLAVES_PERMITIDAS.includes(clave)) {
      return NextResponse.json({ error: 'Clave no permitida' }, { status: 400 });
    }

    const preparado = prepararValor(clave, body?.valor);
    if ('error' in preparado) {
      return NextResponse.json({ error: preparado.error }, { status: 400 });
    }

    const { error } = await supabase
      .from('configuracion')
      .upsert({ clave, valor: preparado.valor, updated_at: new Date().toISOString() }, { onConflict: 'clave' });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}
