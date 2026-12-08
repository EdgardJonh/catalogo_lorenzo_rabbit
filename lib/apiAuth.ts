import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Verifica que la petición venga de un admin con sesión iniciada en Supabase
 * (header `Authorization: Bearer <access_token>`).
 * Devuelve una respuesta 401/500 si no está autorizada, o null si puede continuar.
 */
export async function requireAdmin(req: Request): Promise<NextResponse | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: 'Configuración de Supabase no encontrada' }, { status: 500 });
  }

  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const client = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  return null;
}
