import { createClient } from '@supabase/supabase-js';

// Tipos para la base de datos
export type CategoriaConejo = 'reproductor' | 'ventas' | 'padre' | 'madre';

export interface ConejoDB {
  id: string;
  nombre?: string;
  raza: string;
  sexo: string;
  precio: number;
  tiene_descuento: boolean;
  porcentaje_descuento?: number;
  fecha_nacimiento: string;
  disponibilidad: string;
  foto_principal: string;
  fotos_adicionales: string[];
  reproductor: boolean;
  categoria?: CategoriaConejo;
  visible: boolean;
  id_cruza?: string | null;
  /** Fin del apartado en línea (null con 'Reservado' = reserva manual sin vencimiento) */
  reservado_hasta?: string | null;
  created_at?: string;
  updated_at?: string;
}

// Mapeo de DB a formato de la app
export interface Conejo {
  id: string;
  nombre?: string;
  raza: string;
  sexo: string;
  precio: number;
  tieneDescuento: boolean;
  porcentajeDescuento?: number;
  fechaNacimiento: string;
  disponibilidad: string;
  fotoPrincipal: string;
  fotosAdicionales: string[];
  reproductor: boolean;
  categoria?: CategoriaConejo;
  visible: boolean;
  /** Cruza (camada) de la que nació */
  idCruza?: string | null;
  /** Fin del apartado en línea (ISO). null con "Reservado" = reserva manual sin vencimiento */
  reservadoHasta?: string | null;
}

/** Padre o madre mostrado en el catálogo */
export interface Progenitor {
  id: string;
  nombre?: string;
  raza: string;
  fotoPrincipal: string;
  fotosAdicionales: string[];
}

/** Datos de la camada de un conejo: su cruza y sus padres */
export interface Camada {
  idCruza: string;
  padre: Progenitor | null;
  madre: Progenitor | null;
}

// Tipos para cruzas
export type EstadoCruza = 'programada' | 'en_proceso' | 'completada' | 'cancelada';

export interface CruzaDB {
  id: string;
  id_padre: string;
  id_madre: string;
  fecha_cruza: string;
  fecha_parto_esperado?: string;
  fecha_parto_real?: string;
  estado: EstadoCruza;
  notas?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Cruza {
  id: string;
  idPadre: string;
  idMadre: string;
  fechaCruza: string;
  fechaPartoEsperado?: string;
  fechaPartoReal?: string;
  estado: EstadoCruza;
  notas?: string;
  // Datos relacionados (opcionales, se cargan cuando se necesitan)
  padre?: Conejo;
  madre?: Conejo;
}

// Tipos para gestaciones
export interface GestacionDB {
  id: string;
  id_cruza: string;
  fecha_colocar_nidal?: string;
  fecha_estimada_parto?: string;
  observaciones?: string;
  created_at?: string;
}

export interface Gestacion {
  id: string;
  idCruza: string;
  fechaColocarNidal?: string;
  fechaEstimadaParto?: string;
  observaciones?: string;
}

// Tipos para partos
export interface PartoDB {
  id: string;
  id_cruza: string;
  fecha_parto: string;
  gazapos_totales?: number;
  gazapos_vivos?: number;
  observaciones?: string;
  created_at?: string;
}

export interface Parto {
  id: string;
  idCruza: string;
  fechaParto: string;
  gazaposTotales?: number;
  gazaposVivos?: number;
  observaciones?: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Función para obtener el cliente de Supabase (solo en servidor / RSC).
// En el navegador no se crea aquí: evita un segundo GoTrueClient junto a createSupabaseBrowserClient() del admin.
function getSupabaseClient() {
  if (typeof window !== 'undefined') {
    return null;
  }
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  try {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
      },
    });
  } catch (error) {
    console.error('Error creating Supabase client:', error);
    return null;
  }
}

// Cliente de Supabase (solo se crea si hay credenciales)
// Puede ser null si las credenciales no están configuradas
export const supabase = getSupabaseClient();

// Función para mapear datos de DB a formato de la app
export function mapConejoDBToConejo(conejoDB: ConejoDB): Conejo {
  // Formatear fecha YYYY-MM-DD -> DD-MM-YYYY para mantener la UI consistente
  const iso = conejoDB.fecha_nacimiento;
  let fechaDMY = iso;
  if (iso && /\d{4}-\d{2}-\d{2}/.test(iso)) {
    const [y, m, d] = iso.split('-');
    fechaDMY = `${d}-${m}-${y}`;
  }

  return {
    id: conejoDB.id,
    nombre: conejoDB.nombre,
    raza: conejoDB.raza,
    sexo: conejoDB.sexo,
    precio: conejoDB.precio,
    tieneDescuento: conejoDB.tiene_descuento,
    porcentajeDescuento: conejoDB.porcentaje_descuento ?? (conejoDB.tiene_descuento ? 30 : 0),
    fechaNacimiento: fechaDMY,
    disponibilidad: conejoDB.disponibilidad,
    fotoPrincipal: conejoDB.foto_principal,
    fotosAdicionales: conejoDB.fotos_adicionales || [],
    reproductor: conejoDB.reproductor,
    categoria: conejoDB.categoria || 'ventas',
    visible: conejoDB.visible ?? true, // Default true si no existe
    idCruza: conejoDB.id_cruza ?? null,
    reservadoHasta: conejoDB.reservado_hasta ?? null,
  };
}

// Función para mapear datos de DB a formato de la app (cruzas)
export function mapCruzaDBToCruza(cruzaDB: CruzaDB): Cruza {
  // Formatear fechas YYYY-MM-DD -> DD-MM-YYYY
  const formatDate = (iso?: string): string | undefined => {
    if (!iso) return undefined;
    if (/\d{4}-\d{2}-\d{2}/.test(iso)) {
      const [y, m, d] = iso.split('-');
      return `${d}-${m}-${y}`;
    }
    return iso;
  };

  return {
    id: cruzaDB.id,
    idPadre: cruzaDB.id_padre,
    idMadre: cruzaDB.id_madre,
    fechaCruza: formatDate(cruzaDB.fecha_cruza) || cruzaDB.fecha_cruza,
    fechaPartoEsperado: formatDate(cruzaDB.fecha_parto_esperado),
    fechaPartoReal: formatDate(cruzaDB.fecha_parto_real),
    estado: cruzaDB.estado,
    notas: cruzaDB.notas,
  };
}

// Función para mapear datos de DB a formato de la app (gestaciones)
export function mapGestacionDBToGestacion(gestacionDB: GestacionDB): Gestacion {
  const formatDate = (iso?: string): string | undefined => {
    if (!iso) return undefined;
    if (/\d{4}-\d{2}-\d{2}/.test(iso)) {
      const [y, m, d] = iso.split('-');
      return `${d}-${m}-${y}`;
    }
    return iso;
  };

  return {
    id: gestacionDB.id,
    idCruza: gestacionDB.id_cruza,
    fechaColocarNidal: formatDate(gestacionDB.fecha_colocar_nidal),
    fechaEstimadaParto: formatDate(gestacionDB.fecha_estimada_parto),
    observaciones: gestacionDB.observaciones || undefined,
  };
}

// Función para mapear datos de DB a formato de la app (partos)
export function mapPartoDBToParto(partoDB: PartoDB): Parto {
  const formatDate = (iso?: string): string => {
    if (!iso) return '';
    if (/\d{4}-\d{2}-\d{2}/.test(iso)) {
      const [y, m, d] = iso.split('-');
      return `${d}-${m}-${y}`;
    }
    return iso;
  };

  return {
    id: partoDB.id,
    idCruza: partoDB.id_cruza,
    fechaParto: formatDate(partoDB.fecha_parto),
    gazaposTotales: partoDB.gazapos_totales,
    gazaposVivos: partoDB.gazapos_vivos,
    observaciones: partoDB.observaciones || undefined,
  };
}

// Función para obtener todos los conejos desde Supabase
export async function getConejos(): Promise<Conejo[]> {
  // Si no hay credenciales de Supabase, retornar array vacío
  // El código usará el fallback al JSON
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .eq('visible', true) // Solo conejos visibles en el catálogo público
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching conejos:', error);
      return [];
    }

    return (data || []).map(mapConejoDBToConejo);
  } catch (error) {
    console.error('Error in getConejos:', error);
    return [];
  }
}

// Camadas (cruza + padre y madre) de los conejos dados, indexadas por id de cruza.
// Los padres se cargan aunque estén ocultos en el catálogo.
export async function getCamadas(conejos: { idCruza?: string | null }[]): Promise<Record<string, Camada>> {
  const client = getSupabaseClient();
  const idsCruza = [...new Set(conejos.map((c) => c.idCruza).filter((id): id is string => !!id))];
  if (!client || idsCruza.length === 0) return {};

  try {
    const { data: cruzas, error } = await client
      .from('cruzas')
      .select('id, id_padre, id_madre')
      .in('id', idsCruza);
    if (error || !cruzas) {
      if (error) console.error('Error fetching cruzas para camadas:', error);
      return {};
    }

    const idsPadres = [...new Set(cruzas.flatMap((c) => [c.id_padre, c.id_madre]))];
    const { data: padres, error: errorPadres } = await client
      .from('conejos')
      .select('id, nombre, raza, foto_principal, fotos_adicionales')
      .in('id', idsPadres);
    if (errorPadres) console.error('Error fetching padres:', errorPadres);

    const porId = new Map<string, Progenitor>(
      (padres || []).map((p) => [p.id, {
        id: p.id,
        nombre: p.nombre || undefined,
        raza: p.raza,
        fotoPrincipal: p.foto_principal,
        fotosAdicionales: p.fotos_adicionales || [],
      }])
    );

    return Object.fromEntries(cruzas.map((c) => [c.id, {
      idCruza: c.id,
      padre: porId.get(c.id_padre) ?? null,
      madre: porId.get(c.id_madre) ?? null,
    }]));
  } catch (error) {
    console.error('Error in getCamadas:', error);
    return {};
  }
}

// Fecha de la próxima camada (YYYY-MM-DD) configurada desde el admin. null si no hay.
/** Texto de la política del abono (Configuración del admin), o null si no se ha escrito. */
export async function getPoliticaAbono(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.from('configuracion').select('valor').eq('clave', 'politica_abono').maybeSingle();
  if (error) {
    console.error('Error fetching politica_abono:', error);
    return null;
  }
  return data?.valor || null;
}

export async function getFechaProximaCamada(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('configuracion')
      .select('valor')
      .eq('clave', 'fecha_proxima_camada')
      .maybeSingle();

    if (error) {
      console.error('Error fetching configuracion:', error);
      return null;
    }
    return data?.valor || null;
  } catch (error) {
    console.error('Error in getFechaProximaCamada:', error);
    return null;
  }
}

// Función para obtener todos los conejos (incluyendo no visibles) - para admin
export async function getConejosAdmin(): Promise<Conejo[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching conejos:', error);
      return [];
    }

    return (data || []).map(mapConejoDBToConejo);
  } catch (error) {
    console.error('Error in getConejosAdmin:', error);
    return [];
  }
}

// Función para obtener un conejo por ID
export async function getConejoById(id: string): Promise<Conejo | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching conejo:', error);
      return null;
    }

    return data ? mapConejoDBToConejo(data) : null;
  } catch (error) {
    console.error('Error in getConejoById:', error);
    return null;
  }
}

// Funciones para obtener conejos por categoría (para selección en cruzas)
export async function getConejosPorCategoria(categoria: CategoriaConejo): Promise<Conejo[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .eq('categoria', categoria)
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching conejos por categoria:', error);
      return [];
    }

    return (data || []).map(mapConejoDBToConejo);
  } catch (error) {
    console.error('Error in getConejosPorCategoria:', error);
    return [];
  }
}

// Obtener machos para cruzas (padres)
export async function getMachosParaCruza(): Promise<Conejo[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .eq('sexo', 'Macho')
      .in('categoria', ['reproductor', 'padre'])
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching machos para cruza:', error);
      return [];
    }

    return (data || []).map(mapConejoDBToConejo);
  } catch (error) {
    console.error('Error in getMachosParaCruza:', error);
    return [];
  }
}

// Obtener hembras para cruzas (madres)
export async function getHembrasParaCruza(): Promise<Conejo[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('conejos')
      .select('*')
      .eq('sexo', 'Hembra')
      .in('categoria', ['reproductor', 'madre'])
      .order('id', { ascending: true });

    if (error) {
      console.error('Error fetching hembras para cruza:', error);
      return [];
    }

    return (data || []).map(mapConejoDBToConejo);
  } catch (error) {
    console.error('Error in getHembrasParaCruza:', error);
    return [];
  }
}

// Funciones para cruzas
export async function getCruzas(): Promise<Cruza[]> {
  const client = getSupabaseClient();
  if (!client) {
    return [];
  }

  try {
    const { data, error } = await client
      .from('cruzas')
      .select('*')
      .order('fecha_cruza', { ascending: false });

    if (error) {
      console.error('Error fetching cruzas:', error);
      return [];
    }

    return (data || []).map(mapCruzaDBToCruza);
  } catch (error) {
    console.error('Error in getCruzas:', error);
    return [];
  }
}

export async function getCruzaById(id: string): Promise<Cruza | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  try {
    const { data, error } = await client
      .from('cruzas')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      console.error('Error fetching cruza:', error);
      return null;
    }

    return data ? mapCruzaDBToCruza(data) : null;
  } catch (error) {
    console.error('Error in getCruzaById:', error);
    return null;
  }
}

