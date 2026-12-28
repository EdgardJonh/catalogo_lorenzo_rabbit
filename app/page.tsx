import CatalogoConejos from "./components/CatalogoConejos";
import WhatsappButton from "./components/WhatsappButton";
import conejosData from "../public/data/conejos.json";
import { getConejos, getFechaProximaCamada, getCamadas, getPoliticaAbono, type Camada } from "../lib/supabase";
import type { ConejoCatalogo } from "./components/catalogo";

// Forzar renderizado dinámico (sin caché) para que siempre muestre datos frescos
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  // Con Supabase configurado se usan solo sus datos (si falla, lista vacía).
  // Sin Supabase (p. ej. desarrollo local) se usa public/data/conejos.json.
  const usandoSupabase = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  let conejos: ConejoCatalogo[] = [];
  if (usandoSupabase) {
    try {
      conejos = await getConejos();
    } catch (error) {
      console.error("Error al obtener conejos de Supabase", error);
    }
  } else {
    conejos = conejosData as ConejoCatalogo[];
  }

  const [fechaProximaCamada, camadas, politicaAbono] = await Promise.all([
    getFechaProximaCamada(),
    usandoSupabase ? getCamadas(conejos) : Promise.resolve({} as Record<string, Camada>),
    getPoliticaAbono(),
  ]);

  return (
    <>
      <CatalogoConejos conejos={conejos} camadas={camadas} fechaProximaCamada={fechaProximaCamada} politicaAbono={politicaAbono} />
      <WhatsappButton />
    </>
  );
}
