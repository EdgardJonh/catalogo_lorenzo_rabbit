"use client";
import { useState, useEffect } from "react";
import {
  FaCamera,
  FaTag,
  FaPaw,
  FaVenusMars,
  FaCalendarAlt,
  FaWhatsapp,
  FaBirthdayCake,
} from "react-icons/fa";
import Image from "next/image";
import ConejoModal from "./ConejoModal";
import type { Camada, Progenitor } from "../../lib/supabase";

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
}

/** Formato esperado: DD-MM-YYYY (mismo que en el catálogo). */
function parseFechaNacimiento(fechaStr: string): Date | null {
  try {
    const partes = fechaStr.split("-");
    if (partes.length !== 3) return null;
    const dia = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const año = parseInt(partes[2], 10);
    if (isNaN(dia) || isNaN(mes) || isNaN(año)) return null;
    const fecha = new Date(año, mes, dia);
    fecha.setHours(0, 0, 0, 0);
    if (fecha.getDate() !== dia || fecha.getMonth() !== mes || fecha.getFullYear() !== año) {
      return null;
    }
    return fecha;
  } catch {
    return null;
  }
}

function edadEnMesesDesde(fechaNac: Date): number | null {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const nac = new Date(fechaNac);
  nac.setHours(0, 0, 0, 0);
  if (nac > hoy) return null;
  let meses =
    (hoy.getFullYear() - nac.getFullYear()) * 12 + (hoy.getMonth() - nac.getMonth());
  if (hoy.getDate() < nac.getDate()) meses--;
  return Math.max(0, meses);
}

function textoEdadMeses(meses: number): string {
  if (meses < 1) return "Menos de 1 mes";
  if (meses === 1) return "1 mes";
  return `${meses} meses`;
}

function nombreProgenitor(p: Progenitor): string {
  return p.nombre ? `${p.nombre} (${p.id})` : p.id;
}

function ProgenitorBoton({ progenitor, rol, onClick }: { progenitor: Progenitor | null; rol: "Padre" | "Madre"; onClick: (p: Progenitor) => void }) {
  const color = rol === "Padre" ? "border-sky-400" : "border-pink-400";
  if (!progenitor) {
    return (
      <div className="flex flex-col items-center gap-1 w-24">
        <div className={`w-14 h-14 rounded-full border-2 ${color} bg-gray-100 flex items-center justify-center text-gray-400 text-xs`}>?</div>
        <p className="text-[11px] text-gray-500">{rol}</p>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onClick(progenitor)}
      className="flex flex-col items-center gap-1 w-24 group"
      aria-label={`Ver fotos de ${rol.toLowerCase()} ${nombreProgenitor(progenitor)}`}
    >
      <div className={`relative w-14 h-14 rounded-full overflow-hidden border-2 ${color} transition-transform group-hover:scale-110`}>
        <Image src={progenitor.fotoPrincipal} alt={`${rol}: ${nombreProgenitor(progenitor)}`} fill className="object-cover" sizes="56px" loading="lazy" unoptimized />
      </div>
      <p className="text-[11px] text-gray-500 leading-none">{rol} {rol === "Padre" ? "♂" : "♀"}</p>
      <p className="text-xs font-semibold text-gray-800 leading-tight truncate max-w-full">{progenitor.nombre || progenitor.id}</p>
      <p className="text-[10px] text-gray-500 leading-none">{progenitor.raza}</p>
    </button>
  );
}

export default function ConejoCard({ conejo, camada }: { conejo: Conejo; camada?: Camada }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [progenitorAbierto, setProgenitorAbierto] = useState<Progenitor | null>(null);
  const textoPadres = camada
    ? `
• Padre: ${camada.padre ? nombreProgenitor(camada.padre) : "—"}
• Madre: ${camada.madre ? nombreProgenitor(camada.madre) : "—"}`
    : "";
  const isDisponible = conejo.disponibilidad === "Disponible";

  // Manejo del historial para el modal
  useEffect(() => {
    if (!modalOpen) return;
    // Agrega un estado al historial al abrir el modal
    window.history.pushState({ modal: true }, "");
    const handlePopState = (_e: PopStateEvent) => {
      setModalOpen(false);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      // Si el modal se cierra por otro medio, retrocede el historial si el estado es modal
      if (window.history.state && window.history.state.modal) {
        window.history.back();
      }
    };
  }, [modalOpen]);

  const openPhotoModal = () => {
    if (isDisponible) {
      setModalOpen(true);
    }
  };

  const handleReservar = () => {
    if (!isDisponible) return;
    
    const confirmacion = `¿Usted a seleccionado el conejito ${conejo.id}? Está seguro de hacer la reserva?

🐰 *Conejito seleccionado:*
• ID: ${conejo.id}
• Raza: ${conejo.raza}
• Precio: ${formatoCLP(precioConDescuento)}
• Fecha de nacimiento: ${conejo.fechaNacimiento}
• Disponibilidad: ${conejo.disponibilidad}${textoPadres}

Al confirmar, se abrirá WhatsApp para completar la reserva.`;

    if (window.confirm(confirmacion)) {
      const mensaje = `¡Hola! Me interesa reservar el conejito ${conejo.id} 🐰

📋 *Información del conejito:*
• ID: ${conejo.id}
• Raza: ${conejo.raza}
• Sexo: ${conejo.sexo}
• Fecha de nacimiento: ${conejo.fechaNacimiento}
• Precio: ${formatoCLP(precioConDescuento)}
• Disponibilidad: ${conejo.disponibilidad}${textoPadres}

¿Está disponible para reserva? ¡Gracias! 😊`;

      const numeroWhatsApp = "+56962702742"; // Reemplaza con el número real
      const urlWhatsApp = `https://wa.me/${numeroWhatsApp.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(mensaje)}`;
      
      window.open(urlWhatsApp, '_blank');
    }
  };

  const formatoCLP = (valor: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(valor);
  // Precio con descuento
  const porcentajeDescuento = (conejo as any).porcentajeDescuento ?? (conejo.tieneDescuento ? 30 : 0);
  const precioDes = (porcentajeDescuento / 100) * conejo.precio;
  const precioConDescuento:number  = conejo.tieneDescuento ? (conejo.precio - precioDes): (conejo.precio);

  const fechaNacParsed = parseFechaNacimiento(conejo.fechaNacimiento);
  const mesesEdad =
    fechaNacParsed !== null ? edadEnMesesDesde(fechaNacParsed) : null;

  return (
    <div style={{ fontFamily: "var(--font-roboto)" }} className={`bg-white rounded-xl shadow-md flex flex-col items-center hover:shadow-lg transition-shadow ${
      !isDisponible ? 'opacity-60' : ''
    }`}>
      <div className="relative w-full">
        <div 
          className={`relative w-full h-72 cursor-pointer transition-transform hover:scale-105 ${
            !isDisponible ? 'cursor-not-allowed' : ''
          }`}
          onClick={openPhotoModal}
        >
          <Image
            src={conejo.fotoPrincipal}
            alt={`Foto principal de ${conejo.id}`}
            fill
            className={`object-cover ${
              !isDisponible ? 'grayscale' : ''
            }`}
            sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={false}
            loading="lazy"
            unoptimized
          />
        </div>
        {conejo.tieneDescuento && (
          <div className="absolute top-2 left-2 bg-red-500 text-white px-2 py-1 rounded-xl text-xs">
            -{porcentajeDescuento}%
          </div>
        )}
        <div className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-semibold ${
          isDisponible 
            ? 'bg-green-500 text-white' 
            : 'bg-red-500 text-white'
        }`}>
          {conejo.disponibilidad}
        </div>
        {isDisponible && (
          <div className="absolute bottom-2 left-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded-full text-xs">
            Click para ver fotos
          </div>
        )}
      </div>
      <div className="w-full text-center p-4">
        <h2 className="text-2xl font-bold text-gray-800 mb-3 tracking-wide">{conejo.id}</h2>
        
        <div className="space-y-3 mb-4">
          <div className="flex items-center justify-center space-x-2">
            <FaPaw className="text-blue-500 text-sm" />
            <p className="text-gray-700 font-medium">Raza: <span className="font-semibold text-gray-900">{conejo.raza}</span></p>
          </div>
          
          <div className="flex items-center justify-center space-x-2">
            <FaVenusMars className="text-pink-500 text-sm" />
            <p className="text-gray-700 font-medium">Sexo: <span className="font-semibold text-gray-900">{conejo.sexo}</span></p>
          </div>
          
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center justify-center space-x-2">
              <FaCalendarAlt className="text-green-500 text-sm shrink-0" />
              <p className="text-gray-700 font-medium">
                Nacimiento:{" "}
                <span className="font-semibold text-gray-900">{conejo.fechaNacimiento}</span>
              </p>
            </div>
            {mesesEdad !== null && (
              <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                <FaBirthdayCake className="text-amber-500 text-sm shrink-0" aria-hidden />
                <p>
                  <span className="font-medium text-gray-700">Edad:</span>{" "}
                  <span className="text-gray-900 font-semibold">{textoEdadMeses(mesesEdad)}</span>
                </p>
              </div>
            )}
          </div>
        </div>

        {camada && (
          <div className="mb-4 rounded-xl bg-violet-50 border border-violet-100 px-2 py-3">
            <p className="text-xs font-semibold text-violet-700 mb-2">🐰 Camada {camada.idCruza} · Sus padres</p>
            <div className="flex items-start justify-center gap-2">
              <ProgenitorBoton progenitor={camada.padre} rol="Padre" onClick={setProgenitorAbierto} />
              <span className="text-violet-300 text-lg mt-4" aria-hidden>×</span>
              <ProgenitorBoton progenitor={camada.madre} rol="Madre" onClick={setProgenitorAbierto} />
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-col items-center">
          {conejo.tieneDescuento ? (
            <>
              <div className="flex items-center gap-2 mb-2">
                <FaTag className="text-orange-500 text-sm" />
                <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-sm font-semibold">
                  -{porcentajeDescuento}%
                </span>
                <span className="text-gray-400 line-through text-sm">
                  {formatoCLP(conejo.precio)}
                </span>
              </div>
              <p className="text-2xl font-bold text-green-600">
                {formatoCLP(precioConDescuento)}
              </p>
            </>
          ) : (
            <p className="text-2xl font-bold text-green-600">
              {formatoCLP(conejo.precio)}
            </p>
          )}
        </div>
        
        <div className="flex flex-col gap-3 mt-2">
          <button
            className={`px-4 py-2 rounded-4xl flex items-center gap-2 transition-all duration-300 mx-auto font-bold text-base border-b-[8px] border-t-[1px] border-x-[3px] ${
              isDisponible 
                ? 'bg-yellow-400 text-black border-gray-800 hover:bg-yellow-300 hover:shadow-lg transform hover:scale-105' 
                : 'bg-gray-300 text-gray-500 cursor-not-allowed border-gray-400'
            }`}
            onClick={() => isDisponible && setModalOpen(true)}
            disabled={!isDisponible}
          >
            <FaCamera className="text-sm" /> {isDisponible ? 'Ver más fotos' : 'No disponible'}
          </button>
          
          <button
            className={`px-4 py-2 rounded-4xl flex items-center gap-2 transition-all duration-300 mx-auto font-bold text-base border-b-[8px] border-t-[1px] border-x-[3px] ${
              isDisponible 
                ? 'bg-violet-500 text-white border-violet-700 hover:bg-violet-600 hover:shadow-lg transform hover:scale-105' 
                : 'bg-gray-300 text-gray-500 cursor-not-allowed border-gray-400'
            }`}
            onClick={handleReservar}
            disabled={!isDisponible}
          >
            <FaWhatsapp className="text-sm" /> {isDisponible ? 'Reservar' : 'No disponible'}
          </button>
        </div>
      </div>
      {modalOpen && isDisponible && (
        <ConejoModal
          fotos={[conejo.fotoPrincipal, ...conejo.fotosAdicionales]}
          onClose={() => setModalOpen(false)}
          id={conejo.id}
        />
      )}
      {progenitorAbierto && (
        <ConejoModal
          fotos={[progenitorAbierto.fotoPrincipal, ...progenitorAbierto.fotosAdicionales]}
          onClose={() => setProgenitorAbierto(null)}
          id={nombreProgenitor(progenitorAbierto)}
        />
      )}
    </div>
  );
}