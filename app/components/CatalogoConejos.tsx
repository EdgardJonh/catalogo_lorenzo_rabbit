"use client";
import { useState, useMemo, useEffect } from "react";
import ConejoCard from "./ConejoCard";
import Image from "next/image";
import { luckiestGuy, roboto } from "../fonts";
import VisitUs from "./VisitUs";
import styles  from "../styles/home.module.css";
// import Festividad from "./Festividad";
import Direccion from "./Direccion";
import CatalogoMenu from "./CatalogoMenu";
import BienvenidaModal from "./BienvenidaModal";
import ConejitosDisponiblesBanner from "./ConejitosDisponiblesBanne";
import type { Camada } from "../../lib/supabase";

interface Conejo {
  id: string;
  raza: string;
  sexo: string;
  precio: number;
  tieneDescuento: boolean;
  fechaNacimiento: string;
  disponibilidad: string;
  fotoPrincipal: string;
  fotosAdicionales: string[];
  reproductor: boolean;
  idCruza?: string | null;
}

interface CatalogoConejosProps {
  conejos: Conejo[];
  camadas?: Record<string, Camada>;
  fechaProximaCamada?: string | null;
}

type SeccionCatalogo = "todos" | "reproductores" | "nueva-camada" | "otros";

/** Dentro de cada categoría del catálogo, los conejitos con disponibilidad "Disponible" van primero. */
function ordenarDisponiblesPrimero(lista: Conejo[]): Conejo[] {
  return [...lista].sort((a, b) => {
    const aDisp = a.disponibilidad === "Disponible";
    const bDisp = b.disponibilidad === "Disponible";
    if (aDisp === bDisp) return 0;
    return aDisp ? -1 : 1;
  });
}

export default function CatalogoConejos({ conejos, camadas = {}, fechaProximaCamada }: CatalogoConejosProps) {
  const [seccionActiva, setSeccionActiva] = useState<SeccionCatalogo>("todos");
  const [enLinea, setEnLinea] = useState<boolean | undefined>(undefined);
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

  const sinConexion = enLinea === false;

  // Función para parsear fecha DD-MM-YYYY a Date
  const parseFechaNacimiento = (fechaStr: string): Date | null => {
    try {
      // Formato esperado: DD-MM-YYYY
      const partes = fechaStr.split('-');
      if (partes.length !== 3) return null;
      
      const dia = parseInt(partes[0], 10);
      const mes = parseInt(partes[1], 10) - 1; // Los meses en JS son 0-indexed
      const año = parseInt(partes[2], 10);
      
      if (isNaN(dia) || isNaN(mes) || isNaN(año)) return null;
      
      const fecha = new Date(año, mes, dia);
      // Normalizar a medianoche para comparar solo fechas
      fecha.setHours(0, 0, 0, 0);
      // Validar que la fecha es válida
      if (fecha.getDate() !== dia || fecha.getMonth() !== mes || fecha.getFullYear() !== año) {
        return null;
      }
      
      return fecha;
    } catch {
      return null;
    }
  };

  // Calcular fecha de hace 3 meses (solo fecha, sin hora)
  const fechaLimite = useMemo(() => {
    const hoy = new Date();
    const hace3Meses = new Date();
    hace3Meses.setMonth(hoy.getMonth() - 3);
    // Normalizar a medianoche para comparar solo fechas
    hace3Meses.setHours(0, 0, 0, 0);
    return hace3Meses;
  }, []);

  // Separar conejitos: reproductores, nueva camada (últimos 3 meses) y resto
  const { reproductores, nuevaCamada, restoConejos } = useMemo(() => {
    const reproductoresList = conejos.filter(conejo => conejo.reproductor === true);
    const conejosVenta = conejos.filter(conejo => conejo.reproductor === false);
    
    const nuevaCamadaList: typeof conejos = [];
    const restoConejosList: typeof conejos = [];
    
    conejosVenta.forEach(conejo => {
      const fechaNac = parseFechaNacimiento(conejo.fechaNacimiento);
      
      if (fechaNac) {
        // Si nació en los últimos 3 meses, va a nueva camada
        if (fechaNac >= fechaLimite) {
          nuevaCamadaList.push(conejo);
        } else {
          // Si tiene más de 3 meses, va a otros conejitos
          restoConejosList.push(conejo);
        }
      } else {
        // Si no se puede parsear la fecha, lo ponemos en otros conejitos por defecto
        restoConejosList.push(conejo);
      }
    });
    
    return {
      reproductores: ordenarDisponiblesPrimero(reproductoresList),
      nuevaCamada: ordenarDisponiblesPrimero(nuevaCamadaList),
      restoConejos: ordenarDisponiblesPrimero(restoConejosList),
    };
  }, [conejos, fechaLimite]);

  // Contadores para el menú
  const contadores = {
    todos: conejos.length,
    reproductores: reproductores.length,
    nuevaCamada: nuevaCamada.length,
    otros: restoConejos.length,
  };

  // Determinar qué secciones mostrar según la selección
  const mostrarReproductores = seccionActiva === "todos" || seccionActiva === "reproductores";
  const mostrarNuevaCamada = seccionActiva === "todos" || seccionActiva === "nueva-camada";
  const mostrarOtros = seccionActiva === "todos" || seccionActiva === "otros";

  return (
    <section>
      <BienvenidaModal
        open={mostrarBienvenida}
        onClose={() => setMostrarBienvenida(false)}
      />
      {/* Header con Logo */}
      <div className="text-center mb-8">
        {/* Logo del Criadero con fondo circular naranja */}
        <div className="flex justify-center mb-4">
          <span className="inline-flex items-center justify-center rounded-full bg-orange-500 w-28 h-28">
            <Image
              src="/logos/lorenzo-png.png"
              alt="Logo del Criadero"
              width={90}
              height={90}
              className="h-20 w-20 object-contain"
              priority
            />
          </span>
        </div>
        {/* Títulos con fuentes personalizadas */}
        <div className="text-center mb-4">
           <h1 className={`${luckiestGuy.className} text-3xl md:text-4xl font-bold text-purple-400 mb-1}`}>
        ¡Bienvenidos a <span className={`${luckiestGuy.className} text-4xl text-gray-50`}>LorenZo Rabbit</span>!
      </h1>
        {/* <h1 className={`${luckiestGuy.className} text-5xl text-gray-400 font-bold mb-0`}>LorenZo Rabbit</h1> */}
         <p className={`${roboto.className} text-gray-400 mb-6  mx-auto}`}>
        Descubre el adorable mundo de nuestros conejitos y vive una experiencia única.
      </p>
      
        </div>
        
        {/* <p className={`${roboto.className} text-2xl text-gray-50 mb-2 mt-2`}>Catálogo de Conejos</p> */}
      </div>
      {/* Titulo de catalogo */}
      <h2 className={`${luckiestGuy.className} text-3xl md:text-4xl font-bold text-gray-50 mb-6 text-center`}>
        Catálogo de <span className={`${luckiestGuy.className} text-3xl md:text-4xl font-bold text-purple-400 mb-6`}>Conejos</span>
      </h2>
      <div >
        {/* <Festividad /> */}
      </div>
      <div className={`${roboto.className} max-w-6xl mx-auto pb-3  px-4 sm:px-6 lg:px-8`}>
         <Direccion />
         
         </div>
      {/* Banner de conejitos disponibles */}
      <ConejitosDisponiblesBanner fechaProximaCamada={fechaProximaCamada} />
      {/* Botón para abrir instrucciones de reserva */}
      <div className="flex justify-center mb-6">
        <button
          onClick={() => setMostrarBienvenida(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 hover:border-purple-400/70 text-purple-200 hover:text-white text-sm font-medium transition-all"
        >
          <span>🐇</span> ¿Cómo hacer una reserva?
        </button>
      </div>

      {/* Menú y listas: solo con conexión (el catálogo en vivo no debe mostrarse offline ni datos en caché obsoletos) */}
      {!sinConexion && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
          <CatalogoMenu
            seccionActiva={seccionActiva}
            onSeccionChange={setSeccionActiva}
            contadores={contadores}
          />
        </div>
      )}

      {sinConexion ? (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
          <div className="bg-gradient-to-r from-amber-900/30 to-orange-900/30 rounded-xl p-12 border border-amber-500/40 text-center">
            <div className="text-6xl mb-6">📶</div>
            <h3 className={`${luckiestGuy.className} text-3xl md:text-4xl font-bold text-amber-300 mb-4`}>
              Sin conexión a internet
            </h3>
            <p className="text-lg md:text-xl text-gray-300 mb-2">
              No podemos mostrar el catálogo de conejitos sin una conexión activa.
            </p>
            <p className="text-base md:text-lg text-gray-400">
              Comprueba tu red y vuelve a intentarlo.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Mensaje cuando no hay conejos disponibles */}
          {conejos.length === 0 && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mb-12">
              <div className="bg-gradient-to-r from-purple-900/30 to-indigo-800/30 rounded-xl p-12 border border-purple-500/40 text-center">
                <div className="text-6xl mb-6">🐰</div>
                <h3 className={`${luckiestGuy.className} text-3xl md:text-4xl font-bold text-purple-400 mb-4`}>
                  ¡Hola!
                </h3>
                <p className="text-xl md:text-2xl text-gray-300 mb-2">
                  Gracias por estar aquí
                </p>
                <p className="text-lg md:text-xl text-gray-400">
                  Por el momento no tenemos conejitos disponibles, ¡regresa pronto!
                </p>
              </div>
            </div>
          )}

          {/* Conejitos Reproductores */}
          {mostrarReproductores && reproductores.length > 0 && (
            <div className="mb-12 bg-gradient-to-r from-purple-900/20 to-indigo-800/20 rounded-xl p-8 border border-purple-500/40">
              <h3 className={`${luckiestGuy.className} text-2xl md:text-3xl font-bold text-purple-400 mb-6 text-center`}>
                🐇 Conejitos Reproductores 🐇
              </h3>
              <p className="text-center text-gray-300 mb-6 text-sm md:text-base">
                Nuestros reproductores de excelente calidad genética
              </p>
              <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {reproductores.map((conejo) => (
                  <ConejoCard key={conejo.id} conejo={conejo} camada={conejo.idCruza ? camadas[conejo.idCruza] : undefined} />
                ))}
              </div>
            </div>
          )}

          {/* Nueva Camada Disponible */}
          {mostrarNuevaCamada && nuevaCamada.length > 0 && (
            <div className="mb-12 bg-gradient-to-r from-green-900/20 to-emerald-800/20 rounded-xl p-8 border border-green-500/40">
              <h3 className={`${luckiestGuy.className} text-2xl md:text-3xl font-bold text-green-400 mb-6 text-center`}>
                🐰 Nueva Camada Disponible 🐰
              </h3>
              <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {nuevaCamada.map((conejo) => (
                  <ConejoCard key={conejo.id} conejo={conejo} camada={conejo.idCruza ? camadas[conejo.idCruza] : undefined} />
                ))}
              </div>
            </div>
          )}

          {/* Resto de Conejos */}
          {mostrarOtros && restoConejos.length > 0 && (
            <div>
              <h3 className={`${luckiestGuy.className} text-2xl md:text-3xl font-bold text-gray-50 mb-6 text-center`}>
                Otros Conejitos Disponibles
              </h3>
              <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {restoConejos.map((conejo) => (
                  <ConejoCard key={conejo.id} conejo={conejo} camada={conejo.idCruza ? camadas[conejo.idCruza] : undefined} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
      
      <div className="text-center mt-12">
        <VisitUs />
      </div>
      
    </section>
  );
} 