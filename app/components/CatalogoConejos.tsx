"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { FaSlidersH, FaWhatsapp, FaMapMarkerAlt, FaGlobe, FaSyringe, FaHandHoldingHeart, FaTruck, FaMapSigns } from "react-icons/fa";
import { luckiestGuy } from "../fonts";
import ConejoCard from "./ConejoCard";
import CatalogoMenu, { FILTROS_INICIALES, contarFiltros, type Filtros, type SeccionCatalogo } from "./CatalogoMenu";
import BienvenidaModal from "./BienvenidaModal";
import { mapConejoDBToConejo, type Camada, type ConejoDB } from "../../lib/supabase";
import { createSupabaseBrowserClient } from "../../lib/supabaseBrowser";
import { EVENTO_RESERVADO } from "./misReservas";
import { type ConejoCatalogo, MAPA_PUNTO_ENTREGA, SITIO_WEB, estaDisponible, precioFinal, fechaConDia, parseFecha, urlWhatsapp } from "./catalogo";

interface CatalogoConejosProps {
  conejos: ConejoCatalogo[];
  camadas?: Record<string, Camada>;
  fechaProximaCamada?: string | null;
  politicaAbono?: string | null;
}

const MENSAJE_GENERAL = "Hola, quiero información sobre los conejos disponibles.";

/** Disponibles primero; dentro de cada grupo, los más jóvenes primero. */
function ordenar(lista: ConejoCatalogo[]) {
  const t = (c: ConejoCatalogo) => parseFecha(c.fechaNacimiento)?.getTime() ?? 0;
  return [...lista].sort((a, b) => Number(estaDisponible(b)) - Number(estaDisponible(a)) || t(b) - t(a));
}

const GRUPOS: { id: Exclude<SeccionCatalogo, "todos">; titulo: string; descripcion: string }[] = [
  { id: "nueva-camada", titulo: "Nueva camada", descripcion: "Nacidos en los últimos 3 meses" },
  { id: "otros", titulo: "Jóvenes y adultos", descripcion: "Conejitos con más de 3 meses" },
  { id: "reproductores", titulo: "Nuestros reproductores", descripcion: "Los padres de nuestras camadas, de excelente calidad genética" },
];

/**
 * Mantiene la lista al día sin recargar: escucha los cambios de la tabla
 * "conejos" en Supabase (reservas, cambios del admin) y vuelve a pedirla al
 * conectarse y cuando el usuario regresa a la pestaña, por si se perdió algo.
 */
function useConejosEnVivo(iniciales: ConejoCatalogo[]) {
  const [conejos, setConejos] = useState(iniciales);
  // Re-render periódico para que un apartado vencido vuelva a mostrarse disponible
  const [, setTick] = useState(0);

  // Reserva o cancelación hecha en este navegador: se refleja al instante (el tiempo real llega después)
  useEffect(() => {
    const alReservar = (e: Event) => {
      const { id, disponibilidad, reservadoHasta } =
        (e as CustomEvent<{ id: string; disponibilidad: string; reservadoHasta: string | null }>).detail;
      setConejos((lista) => lista.map((c) => (c.id === id ? { ...c, disponibilidad, reservadoHasta } : c)));
    };
    window.addEventListener(EVENTO_RESERVADO, alReservar);
    return () => window.removeEventListener(EVENTO_RESERVADO, alReservar);
  }, []);

  useEffect(() => {
    let client: ReturnType<typeof createSupabaseBrowserClient>;
    try {
      client = createSupabaseBrowserClient();
    } catch {
      return; // Sin Supabase (datos locales): nada que escuchar
    }

    const recargar = async () => {
      const { data, error } = await client
        .from("conejos").select("*").eq("visible", true).order("created_at", { ascending: false });
      if (!error && data) setConejos(data.map((c) => mapConejoDBToConejo(c as ConejoDB)));
    };

    const canal = client
      .channel("catalogo-conejos")
      .on("postgres_changes", { event: "*", schema: "public", table: "conejos" }, (cambio) => {
        if (cambio.eventType === "DELETE") {
          const id = (cambio.old as { id?: string }).id;
          setConejos((lista) => lista.filter((c) => c.id !== id));
          return;
        }
        const nuevo = mapConejoDBToConejo(cambio.new as ConejoDB);
        setConejos((lista) => {
          const existe = lista.some((c) => c.id === nuevo.id);
          if (!nuevo.visible) return lista.filter((c) => c.id !== nuevo.id);
          return existe ? lista.map((c) => (c.id === nuevo.id ? nuevo : c)) : [nuevo, ...lista];
        });
      })
      .subscribe((estado) => {
        // Al (re)conectar se recarga por si hubo cambios mientras no se escuchaba
        if (estado === "SUBSCRIBED") recargar();
      });

    const alVolver = () => { if (document.visibilityState === "visible") recargar(); };
    document.addEventListener("visibilitychange", alVolver);
    const tick = setInterval(() => setTick((n) => n + 1), 30_000);

    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      clearInterval(tick);
      client.removeChannel(canal);
    };
  }, []);

  return conejos;
}

export default function CatalogoConejos({ conejos: conejosIniciales, camadas = {}, fechaProximaCamada, politicaAbono }: CatalogoConejosProps) {
  const conejos = useConejosEnVivo(conejosIniciales);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_INICIALES);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
  const cerrarFiltros = useCallback(() => setFiltrosAbiertos(false), []);
  const [enLinea, setEnLinea] = useState(true);
  const [mostrarBienvenida, setMostrarBienvenida] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const sync = () => setEnLinea(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  // Separar en grupos: reproductores, nueva camada (últimos 3 meses) y el resto
  const grupos = useMemo(() => {
    const limite = new Date();
    limite.setMonth(limite.getMonth() - 3);
    limite.setHours(0, 0, 0, 0);
    const g: Record<Exclude<SeccionCatalogo, "todos">, ConejoCatalogo[]> = { "nueva-camada": [], otros: [], reproductores: [] };
    for (const c of conejos) {
      if (c.reproductor) g.reproductores.push(c);
      else {
        const nac = parseFecha(c.fechaNacimiento);
        (nac && nac >= limite ? g["nueva-camada"] : g.otros).push(c);
      }
    }
    return g;
  }, [conejos]);

  const razas = useMemo(() => [...new Set(conejos.map(c => c.raza).filter(Boolean))].sort(), [conejos]);
  const rangoPrecio = useMemo<[number, number]>(() => {
    const precios = conejos.map(precioFinal).filter(p => p > 0);
    return precios.length ? [Math.min(...precios), Math.max(...precios)] : [0, 0];
  }, [conejos]);
  const filtrar = (lista: ConejoCatalogo[]) =>
    ordenar(lista.filter(c =>
      (filtros.razas.length === 0 || filtros.razas.includes(c.raza)) &&
      (filtros.sexos.length === 0 || filtros.sexos.includes(c.sexo)) &&
      (!filtros.soloDisponibles || estaDisponible(c)) &&
      (!filtros.precio || (precioFinal(c) >= filtros.precio[0] && precioFinal(c) <= filtros.precio[1]))
    ));

  const contadores: Record<SeccionCatalogo, number> = {
    todos: conejos.length,
    "nueva-camada": grupos["nueva-camada"].length,
    otros: grupos.otros.length,
    reproductores: grupos.reproductores.length,
  };

  const visibles = GRUPOS
    .filter(g => filtros.seccion === "todos" || filtros.seccion === g.id)
    .map(g => ({ ...g, lista: filtrar(grupos[g.id]) }))
    .filter(g => g.lista.length > 0);
  const totalVisibles = visibles.reduce((n, g) => n + g.lista.length, 0);

  const disponibles = conejos.filter(c => estaDisponible(c) && !c.reproductor).length;

  // La fecha de la próxima entrega solo se muestra si aún no pasa
  const hoy = new Date();
  const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const proximaCamada = fechaProximaCamada && fechaProximaCamada >= hoyISO ? fechaConDia(fechaProximaCamada) : null;

  return (
    <div className="min-h-screen bg-[#f7f4fc] text-gray-900">
      <BienvenidaModal open={mostrarBienvenida} onClose={() => setMostrarBienvenida(false)} disponiblesPara={proximaCamada} hayDisponibles={disponibles > 0} politicaAbono={politicaAbono} />

      {/* ── Encabezado ── */}
      <header className="sticky top-0 z-40 border-b border-violet-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <a href="#inicio" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-700 p-1 shadow-md shadow-violet-700/30">
              <Image src="/logos/logo-blanco.png" alt="" width={40} height={34} className="h-auto w-full" priority />
            </span>
            <span className="leading-tight">
              <span className={`${luckiestGuy.className} block text-lg tracking-wide text-violet-800`}>LorenZo Rabbit</span>
              <span className="block text-xs text-gray-500">Criadero · Osorno</span>
            </span>
          </a>
          <nav className="ml-auto hidden items-center gap-1 text-sm font-medium text-gray-600 md:flex">
            <a href="#catalogo" className="rounded-full px-3 py-2 hover:bg-violet-50 hover:text-violet-700">Conejitos</a>
            <button type="button" onClick={() => setMostrarBienvenida(true)} className="rounded-full px-3 py-2 hover:bg-violet-50 hover:text-violet-700">Cómo reservar</button>
            <a href="#contacto" className="rounded-full px-3 py-2 hover:bg-violet-50 hover:text-violet-700">Contacto</a>
          </nav>
          <a
            href={urlWhatsapp(MENSAJE_GENERAL)} target="_blank" rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-emerald-600 md:ml-2"
          >
            <FaWhatsapp className="text-base" /> <span className="hidden sm:inline">WhatsApp</span>
          </a>
        </div>
      </header>

      <main id="inicio" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        {/* ── Portada ── */}
        <section className="relative mt-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-violet-800 via-violet-700 to-fuchsia-600 px-6 py-10 text-white shadow-xl shadow-violet-900/20 sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-orange-400/20 blur-3xl" aria-hidden />
          <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                <FaMapMarkerAlt /> Osorno, Región de Los Lagos
              </p>
              <h1 className={`${luckiestGuy.className} mt-4 text-4xl leading-[1.05] tracking-wide sm:text-5xl`}>
                ¡Bienvenidos a <span className="text-yellow-300">LorenZo Rabbit</span>!
              </h1>
              <p className="mt-4 max-w-md text-base text-violet-100 sm:text-lg">
                Conejitos Mini Lop, Holland Lop y Fuzzy Lop criados con cariño. Elige el tuyo y resérvalo por WhatsApp.
              </p>
              {proximaCamada && (
                <div className="mt-6 inline-flex items-center gap-4 rounded-2xl bg-white py-3 pl-3 pr-6 text-violet-950 shadow-xl ring-4 ring-yellow-300/60">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-yellow-300 text-2xl">🐰</span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-violet-600">Conejitos disponibles para:</p>
                    <p className="text-xl font-extrabold leading-tight sm:text-2xl">{proximaCamada}</p>
                  </div>
                </div>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="#catalogo" className="rounded-full bg-yellow-300 px-6 py-3 font-bold text-violet-950 shadow-lg transition-transform hover:-translate-y-0.5">
                  Ver conejitos
                </a>
                <button type="button" onClick={() => setMostrarBienvenida(true)} className="rounded-full border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10">
                  ¿Cómo reservar?
                </button>
              </div>
              <div className="mt-7 flex flex-wrap gap-2 text-sm">
                {disponibles > 0 && (
                  <span className="rounded-2xl bg-white/15 px-4 py-2 backdrop-blur-sm">
                    <b className="text-lg">{disponibles}</b> {disponibles === 1 ? "conejito disponible" : "conejitos disponibles"}
                  </span>
                )}
              </div>
            </div>
            <div className="mx-auto hidden w-full max-w-xs md:block">
              <Image src="/logos/logo-blanco.png" alt="Logo LorenZo Criadero Rabbit" width={640} height={548} className="h-auto w-full drop-shadow-2xl" priority />
            </div>
          </div>
        </section>

        {/* ── Beneficios ── */}
        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            { icono: <FaSyringe />, titulo: "Desparasitados y vitaminizados", texto: "Todos se entregan sanos y listos para su nuevo hogar.", clase: "bg-emerald-100 text-emerald-600" },
            { icono: <FaHandHoldingHeart />, titulo: "Reserva con el 50 %", texto: "El resto lo pagas el día de la entrega.", clase: "bg-violet-100 text-violet-600" },
          ].map(b => (
            <div key={b.titulo} className="flex items-start gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg ${b.clase}`}>{b.icono}</span>
              <div>
                <p className="font-semibold text-gray-900">{b.titulo}</p>
                <p className="text-sm text-gray-500">{b.texto}</p>
              </div>
            </div>
          ))}
        </section>

        {/* ── Entrega ── */}
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-900">
            <FaTruck className="text-orange-500" /> Opciones de entrega
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { titulo: "Entrega gratis", precio: "Gratis", detalle: "En Ruta U-40, camino a Maicolpué km 4.", clase: "bg-emerald-100 text-emerald-700" },
              { titulo: "Domicilio en Osorno", precio: "$10.000", detalle: "Te lo llevamos a tu casa dentro de Osorno.", clase: "bg-orange-100 text-orange-700" },
              { titulo: "Fuera de Osorno", precio: "$1.000 por km", detalle: "Despacho a domicilio, se coordina por WhatsApp.", clase: "bg-amber-100 text-amber-800" },
            ].map(e => (
              <div key={e.titulo} className="flex flex-col gap-2 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
                <p className="font-semibold text-gray-900">{e.titulo}</p>
                <span className={`w-fit rounded-full px-3 py-1 text-lg font-extrabold ${e.clase}`}>{e.precio}</span>
                <p className="text-sm text-gray-500">{e.detalle}</p>
              </div>
            ))}
            <a
              href={MAPA_PUNTO_ENTREGA} target="_blank" rel="noopener noreferrer"
              className="group flex flex-col gap-2 rounded-3xl bg-sky-600 p-4 text-white shadow-md shadow-sky-600/25 transition-transform hover:-translate-y-0.5 hover:bg-sky-700"
            >
              <p className="flex items-center gap-2 font-semibold"><FaMapMarkerAlt /> Punto de entrega gratis</p>
              <p className="text-sm text-sky-100">Referencia: por donde están las canchas de baby fútbol Espacio al Mar.</p>
              <span className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-sky-700">
                <FaMapSigns /> Abrir en Google Maps
              </span>
            </a>
          </div>
        </section>

        {/* ── Catálogo ── */}
        <section id="catalogo" className="scroll-mt-20 pt-12">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className={`${luckiestGuy.className} text-3xl tracking-wide text-violet-900 sm:text-4xl`}>Catálogo de conejitos</h2>
              <p className="text-gray-500">Toca una foto para ver la galería completa.</p>
            </div>
          </div>

          {!enLinea ? (
            <EstadoVacio emoji="📶" titulo="Sin conexión a internet" texto="No podemos mostrar el catálogo sin conexión. Comprueba tu red y vuelve a intentarlo." />
          ) : conejos.length === 0 ? (
            <EstadoVacio
              emoji="🐰" titulo="¡Gracias por visitarnos!"
              texto={proximaCamada ? `Por ahora no hay conejitos publicados. Tendremos conejitos disponibles para el ${proximaCamada.toLowerCase()}.` : "Por el momento no tenemos conejitos disponibles, ¡regresa pronto!"}
            />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[17rem_1fr]">
              <CatalogoMenu
                filtros={filtros} onChange={setFiltros} contadores={contadores}
                razas={razas} rangoPrecio={rangoPrecio} resultados={totalVisibles}
                abierto={filtrosAbiertos} onCerrar={cerrarFiltros}
              />

              <div className="min-w-0">
                {/* Botón de filtros en celular */}
                <div className="sticky top-16 z-30 -mx-4 mb-2 flex items-center gap-3 bg-[#f7f4fc]/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
                  <button
                    type="button" onClick={() => setFiltrosAbiertos(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 shadow-sm ring-1 ring-black/5"
                  >
                    <FaSlidersH className="text-violet-600" /> Filtros
                    {contarFiltros(filtros) > 0 && <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs text-white">{contarFiltros(filtros)}</span>}
                  </button>
                  <p className="text-sm text-gray-500">{totalVisibles} {totalVisibles === 1 ? "conejito" : "conejitos"}</p>
                </div>

                {visibles.length === 0 ? (
                  <EstadoVacio
                    emoji="🔍" titulo="Sin resultados"
                    texto="No hay conejitos con esos filtros."
                    accion={{ texto: "Quitar filtros", onClick: () => setFiltros(FILTROS_INICIALES) }}
                  />
                ) : (
                  <div className="space-y-10">
                    {visibles.map(g => (
                      <div key={g.id}>
                        <div className="mb-4 flex items-baseline gap-3">
                          <h3 className="text-xl font-bold text-gray-900 sm:text-2xl">{g.titulo}</h3>
                          <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-sm font-semibold text-violet-700">{g.lista.length}</span>
                          <p className="hidden text-sm text-gray-500 sm:block">{g.descripcion}</p>
                        </div>
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                          {g.lista.map(c => (
                            <ConejoCard key={c.id} conejo={c} camada={c.idCruza ? camadas[c.idCruza] : undefined} politicaAbono={politicaAbono} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* ── Contacto ── */}
      <footer id="contacto" className="bg-violet-950 text-violet-100">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div className="flex items-center gap-4">
            <Image src="/logos/logo-blanco.png" alt="" width={96} height={82} className="h-auto w-24" />
            <p className="text-sm text-violet-300">Criadero de conejos de raza en el sur de Chile.</p>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold uppercase tracking-wide text-white">Dónde estamos</p>
            <p className="flex items-start gap-2"><FaMapMarkerAlt className="mt-0.5 shrink-0 text-orange-300" /> Osorno, Región de Los Lagos, Chile 🗻</p>
            <p className="text-violet-300">Punto de entrega gratis: Ruta U-40, camino a Maicolpué km 4.</p>
            <p className="text-violet-300">Referencia: por donde están las canchas de baby fútbol Espacio al Mar.</p>
            <a href={MAPA_PUNTO_ENTREGA} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-sky-300 hover:text-white">
              <FaMapSigns /> Ver en Google Maps
            </a>
          </div>
          <div className="space-y-3 text-sm">
            <p className="font-semibold uppercase tracking-wide text-white">Contacto</p>
            <a href={urlWhatsapp(MENSAJE_GENERAL)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white">
              <FaWhatsapp className="text-emerald-400" /> +56 9 6270 2742
            </a>
            <a href={SITIO_WEB} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white">
              <FaGlobe className="text-sky-300" /> criaderolorenzo.cl
            </a>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs text-violet-400">
          © {new Date().getFullYear()} Criadero LorenZo Rabbit
        </p>
      </footer>
    </div>
  );
}

function EstadoVacio({ emoji, titulo, texto, accion }: { emoji: string; titulo: string; texto: string; accion?: { texto: string; onClick: () => void } }) {
  return (
    <div className="mx-auto mt-4 max-w-xl rounded-3xl bg-white px-6 py-12 text-center shadow-sm ring-1 ring-black/5">
      <p className="text-5xl" aria-hidden>{emoji}</p>
      <h3 className={`${luckiestGuy.className} mt-4 text-2xl tracking-wide text-violet-800`}>{titulo}</h3>
      <p className="mt-2 text-gray-500">{texto}</p>
      {accion && (
        <button type="button" onClick={accion.onClick} className="mt-5 rounded-full bg-violet-600 px-5 py-2.5 font-semibold text-white hover:bg-violet-700">
          {accion.texto}
        </button>
      )}
    </div>
  );
}
