import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/apiAuth';

export const runtime = 'nodejs';

const CLAVES_PERMITIDAS = ['fecha_proxima_camada'];

function getSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Configuración de Supabase no encontrada');
  }

  return createClient(supabaseUrl, serviceRoleKey);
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
    const { clave, valor } = body ?? {};

    if (!CLAVES_PERMITIDAS.includes(clave)) {
      return NextResponse.json({ error: 'Clave no permitida' }, { status: 400 });
    }
    if (clave === 'fecha_proxima_camada' && valor && !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      return NextResponse.json({ error: 'Fecha inválida (YYYY-MM-DD)' }, { status: 400 });
    }

    const { error } = await supabase
      .from('configuracion')
      .upsert({ clave, valor: valor || null, updated_at: new Date().toISOString() }, { onConflict: 'clave' });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'Error' }, { status: 500 });
  }
}
