"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { FaCamera, FaWhatsapp, FaTimes } from "react-icons/fa";
import ConejoModal from "./ConejoModal";
import type { Camada, Progenitor } from "../../lib/supabase";
import {
  type ConejoCatalogo, descuentoDe, estaDisponible, formatoCLP, precioFinal, sinOptimizar, textoEdad, urlWhatsapp,
} from "./catalogo";

const nombreProgenitor = (p: Progenitor) => (p.nombre ? `${p.nombre} (${p.id})` : p.id);

function Progenitor({ progenitor, rol, onClick }: { progenitor: Progenitor | null; rol: "Padre" | "Madre"; onClick: (p: Progenitor) => void }) {
  const anillo = rol === "Padre" ? "ring-sky-300" : "ring-pink-300";
  const simbolo = rol === "Padre" ? "♂" : "♀";
  if (!progenitor) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs text-gray-400 ring-2 ${anillo}`}>?</div>
        <p className="text-xs text-gray-400">{rol}</p>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onClick(progenitor)}
      className="group flex min-w-0 flex-1 items-center gap-2 rounded-xl p-1 text-left transition-colors hover:bg-violet-50"
      aria-label={`Ver fotos de ${rol.toLowerCase()} ${nombreProgenitor(progenitor)}`}
    >
      <span className={`relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ${anillo}`}>
        <Image src={progenitor.fotoPrincipal} alt="" fill className="object-cover" sizes="36px" loading="lazy" unoptimized={sinOptimizar(progenitor.fotoPrincipal)} />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] leading-none text-gray-500">{rol} {simbolo}</span>
        <span className="block truncate text-sm font-semibold text-gray-800 group-hover:text-violet-700">{progenitor.nombre || progenitor.id}</span>
      </span>
    </button>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="rounded-xl bg-gray-50 px-2 py-1.5 text-center">
      <p className="text-[10px] font-medium uppercase tracking-wide text-gray-500">{etiqueta}</p>
      <p className="truncate text-sm font-semibold text-gray-800">{valor}</p>
    </div>
  );
}

export default function ConejoCard({ conejo, camada }: { conejo: ConejoCatalogo; camada?: Camada }) {
  const [galeriaAbierta, setGaleriaAbierta] = useState(false);
  const [reservaAbierta, setReservaAbierta] = useState(false);
  const [progenitorAbierto, setProgenitorAbierto] = useState<Progenitor | null>(null);

  const disponible = estaDisponible(conejo);
  const descuento = descuentoDe(conejo);
  const precio = precioFinal(conejo);
  const edad = textoEdad(conejo.fechaNacimiento);
  const fotos = [conejo.fotoPrincipal, ...conejo.fotosAdicionales.filter(f => f && f !== conejo.fotoPrincipal)];
  const titulo = conejo.nombre || conejo.id;
  const esMacho = conejo.sexo.toLowerCase().startsWith("m");

  // El botón "atrás" del celular cierra la galería en vez de salir de la página
  useEffect(() => {
    if (!galeriaAbierta) return;
    window.history.pushState({ modal: true }, "");
    const alVolver = () => setGaleriaAbierta(false);
    window.addEventListener("popstate", alVolver);
    return () => {
      window.removeEventListener("popstate", alVolver);
      if (window.history.state?.modal) window.history.back();
    };
  }, [galeriaAbierta]);

  const irAWhatsapp = () => {
    const padres = camada
      ? `\n• Padre: ${camada.padre ? nombreProgenitor(camada.padre) : "—"}\n• Madre: ${camada.madre ? nombreProgenitor(camada.madre) : "—"}`
      : "";
    const mensaje = `¡Hola! Me interesa reservar a ${conejo.nombre ? `${conejo.nombre} (${conejo.id})` : `el conejito ${conejo.id}`} 🐰

📋 *Información del conejito:*
• ID: ${conejo.id}
• Raza: ${conejo.raza}
• Sexo: ${conejo.sexo}
• Fecha de nacimiento: ${conejo.fechaNacimiento}
• Precio: ${formatoCLP(precio)}${padres}

¿Está disponible para reserva? ¡Gracias! 😊`;
    window.open(urlWhatsapp(mensaje), "_blank", "noopener,noreferrer");
    setReservaAbierta(false);
  };

  return (
    <article className="group/card flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5 transition-shadow hover:shadow-xl">
      {/* Foto */}
      <button
        type="button"
        onClick={() => setGaleriaAbierta(true)}
        className="relative block aspect-[4/5] w-full overflow-hidden bg-gray-100"
        aria-label={`Ver fotos de ${titulo}`}
      >
        <Image
          src={conejo.fotoPrincipal}
          alt={`${titulo}, ${conejo.raza}`}
          fill
          className={`object-cover transition-transform duration-500 group-hover/card:scale-105 ${disponible ? "" : "grayscale-[60%]"}`}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          quality={70}
          loading="lazy"
          unoptimized={sinOptimizar(conejo.fotoPrincipal)}
        />
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${disponible ? "bg-emerald-500 text-white" : "bg-gray-800/80 text-white"}`}>
          {disponible ? "Disponible" : "No disponible"}
        </span>
        {descuento > 0 && disponible && (
          <span className="absolute right-3 top-3 rounded-full bg-rose-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            -{descuento}%
          </span>
        )}
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
          <FaCamera aria-hidden /> {fotos.length} {fotos.length === 1 ? "foto" : "fotos"}
        </span>
      </button>

      {/* Información */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-xl font-bold text-gray-900">{titulo}</h3>
            {conejo.nombre && <p className="text-xs text-gray-500">Código {conejo.id}</p>}
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${esMacho ? "bg-sky-100 text-sky-700" : "bg-pink-100 text-pink-700"}`}
          >
            {esMacho ? "♂" : "♀"} {conejo.sexo}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Dato etiqueta="Raza" valor={conejo.raza} />
          <Dato etiqueta="Edad" valor={edad ?? conejo.fechaNacimiento} />
        </div>

        {camada && (
          <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-2">
            <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-violet-600">Sus padres</p>
            <div className="flex gap-1">
              <Progenitor progenitor={camada.padre} rol="Padre" onClick={setProgenitorAbierto} />
              <Progenitor progenitor={camada.madre} rol="Madre" onClick={setProgenitorAbierto} />
            </div>
          </div>
        )}

        {/* Precio y reserva */}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            {descuento > 0 && (
              <p className="text-sm text-gray-400 line-through">{formatoCLP(conejo.precio)}</p>
            )}
            <p className="text-2xl font-extrabold text-gray-900">{formatoCLP(precio)}</p>
          </div>
          <button
            type="button"
            onClick={() => setGaleriaAbierta(true)}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-violet-700 hover:bg-violet-50"
          >
            Ver fotos
          </button>
        </div>
        <button
          type="button"
          onClick={() => setReservaAbierta(true)}
          disabled={!disponible}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-base font-bold transition-all ${
            disponible
              ? "bg-violet-600 text-white shadow-md shadow-violet-600/25 hover:bg-violet-700 active:scale-[0.98]"
              : "cursor-not-allowed bg-gray-100 text-gray-400"
          }`}
        >
          {disponible ? <><FaWhatsapp className="text-lg" /> Reservar</> : "No disponible"}
        </button>
      </div>

      {galeriaAbierta && (
        <ConejoModal fotos={fotos} onClose={() => setGaleriaAbierta(false)} id={titulo}>
          <DetalleConejo
            conejo={conejo} titulo={titulo} camada={camada} edad={edad} precio={precio} descuento={descuento}
            disponible={disponible} esMacho={esMacho}
            onReservar={() => { setGaleriaAbierta(false); setReservaAbierta(true); }}
            onProgenitor={p => { setGaleriaAbierta(false); setProgenitorAbierto(p); }}
          />
        </ConejoModal>
      )}
      {progenitorAbierto && (
        <ConejoModal
          fotos={[progenitorAbierto.fotoPrincipal, ...progenitorAbierto.fotosAdicionales]}
          onClose={() => setProgenitorAbierto(null)}
          id={nombreProgenitor(progenitorAbierto)}
        />
      )}
      {reservaAbierta && (
        <ConfirmarReserva
          conejo={conejo} titulo={titulo} precio={precio}
          onCancelar={() => setReservaAbierta(false)} onConfirmar={irAWhatsapp}
        />
      )}
    </article>
  );
}

/** Resumen antes de abrir WhatsApp (reemplaza al confirm() del navegador). */
function ConfirmarReserva({ conejo, titulo, precio, onCancelar, onConfirmar }: {
  conejo: ConejoCatalogo; titulo: string; precio: number; onCancelar: () => void; onConfirmar: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onCancelar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancelar]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center" onClick={onCancelar} role="dialog" aria-modal="true" aria-label={`Reservar a ${titulo}`}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
        <button type="button" onClick={onCancelar} className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-gray-500 hover:text-gray-800" aria-label="Cerrar">
          <FaTimes />
        </button>
        <div className="flex items-center gap-4 border-b p-5">
          <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
            <Image src={conejo.fotoPrincipal} alt="" fill className="object-cover" sizes="80px" unoptimized={sinOptimizar(conejo.fotoPrincipal)} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">Vas a reservar a</p>
            <p className="truncate text-xl font-bold text-gray-900">{titulo}</p>
            <p className="text-sm text-gray-500">{conejo.raza} · {conejo.sexo}</p>
          </div>
        </div>
        <div className="space-y-2 p-5 text-sm">
          <div className="flex justify-between"><span className="text-gray-500">Precio</span><span className="font-bold text-gray-900">{formatoCLP(precio)}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">Reserva (50 %)</span><span className="font-bold text-violet-700">{formatoCLP(Math.round(precio / 2))}</span></div>
          <p className="pt-2 text-xs leading-relaxed text-gray-500">
            Se abrirá WhatsApp con los datos del conejito para coordinar la reserva. El 50 % restante se paga el día de la entrega.
          </p>
        </div>
        <div className="flex gap-2 p-5 pt-0">
          <button type="button" onClick={onCancelar} className="flex-1 rounded-2xl border border-gray-200 py-3 font-semibold text-gray-700 hover:bg-gray-50">
            Cancelar
          </button>
          <button type="button" onClick={onConfirmar} className="flex flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 font-bold text-white hover:bg-emerald-600">
            <FaWhatsapp className="text-lg" /> Ir a WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}

/** Panel de información dentro del visor de fotos. */
function DetalleConejo({ conejo, titulo, camada, edad, precio, descuento, disponible, esMacho, onReservar, onProgenitor }: {
  conejo: ConejoCatalogo; titulo: string; camada?: Camada; edad: string | null; precio: number; descuento: number;
  disponible: boolean; esMacho: boolean; onReservar: () => void; onProgenitor: (p: Progenitor) => void;
}) {
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="pr-10 md:pr-12">
        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${disponible ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
          {disponible ? "Disponible" : "No disponible"}
        </span>
        <h2 className="mt-2 text-3xl font-extrabold text-gray-900">{titulo}</h2>
        {conejo.nombre && <p className="text-sm text-gray-500">Código {conejo.id}</p>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Dato etiqueta="Raza" valor={conejo.raza} />
        <Dato etiqueta="Sexo" valor={`${esMacho ? "♂" : "♀"} ${conejo.sexo}`} />
        <Dato etiqueta="Edad" valor={edad ?? "—"} />
      </div>
      <p className="-mt-2 text-sm text-gray-500">Nació el {conejo.fechaNacimiento}</p>

      {camada && (
        <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
          <p className="pb-2 text-xs font-semibold uppercase tracking-wide text-violet-600">Sus padres · toca para ver sus fotos</p>
          <div className="flex gap-2">
            <Progenitor progenitor={camada.padre} rol="Padre" onClick={onProgenitor} />
            <Progenitor progenitor={camada.madre} rol="Madre" onClick={onProgenitor} />
          </div>
        </div>
      )}

      <div className="mt-auto space-y-3 border-t pt-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            {descuento > 0 && <p className="text-sm text-gray-400 line-through">{formatoCLP(conejo.precio)}</p>}
            <p className="text-3xl font-extrabold text-gray-900">{formatoCLP(precio)}</p>
          </div>
          {descuento > 0 && <span className="rounded-full bg-rose-100 px-3 py-1 text-sm font-bold text-rose-600">-{descuento}%</span>}
        </div>
        {disponible && <p className="text-sm text-gray-500">Reserva con el 50 %: <b className="text-violet-700">{formatoCLP(Math.round(precio / 2))}</b></p>}
        <button
          type="button"
          onClick={onReservar}
          disabled={!disponible}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold transition-all ${
            disponible ? "bg-violet-600 text-white shadow-md shadow-violet-600/25 hover:bg-violet-700 active:scale-[0.98]" : "cursor-not-allowed bg-gray-100 text-gray-400"
          }`}
        >
          {disponible ? <><FaWhatsapp className="text-lg" /> Reservar por WhatsApp</> : "No disponible"}
        </button>
      </div>
    </div>
  );
}
