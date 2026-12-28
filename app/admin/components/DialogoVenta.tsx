"use client";
/** Diálogos de las etapas de venta: registrar abono, entrega, reagendar y cancelar. */
import { useEffect, useState, type ReactNode } from "react";
import type { Conejo } from "../../../lib/supabase";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { Etiqueta, Pastillas, campoSuave, convertDMYToYMD, textareaSuave, sumarDias } from "./formDesign";
import { DIAS_ENTREGA } from "./ciclo";
import { diasEntre, fechaCorta, hoyISO } from "./crianza";
import {
  DESTINOS_ABONO, type ReservaVenta, accionVenta, fechaMinimaEntrega, formatoCLP, precioDe, saldoDe,
} from "./ventas";

export type Dialogo =
  | { tipo: "abonar"; conejo: Conejo; reserva?: ReservaVenta }
  | { tipo: "entregar" | "reagendar" | "cancelar"; conejo?: Conejo; reserva: ReservaVenta };

function Marco({ titulo, subtitulo, onCerrar, children }: { titulo: string; subtitulo?: string; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div>
            <h2 className="text-lg font-bold">{titulo}</h2>
            {subtitulo && <p className="text-sm text-muted-foreground">{subtitulo}</p>}
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onCerrar} title="Cerrar"><X className="h-4 w-4" /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Pie({ guardando, texto, onCerrar, peligro }: { guardando: boolean; texto: string; onCerrar: () => void; peligro?: boolean }) {
  return (
    <div className="flex justify-end gap-2 border-t border-border p-4">
      <Button type="button" variant="outline" onClick={onCerrar} className="rounded-full">Volver</Button>
      <Button
        type="submit"
        disabled={guardando}
        className={cn("rounded-full px-5 text-white", peligro ? "bg-red-600 hover:bg-red-700" : "bg-violet-600 hover:bg-violet-700")}
      >
        {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {texto}
      </Button>
    </div>
  );
}

const Aviso = ({ children }: { children: ReactNode }) => (
  <p className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{children}</span>
  </p>
);

const Resumen = ({ filas }: { filas: [string, string, string?][] }) => (
  <div className="space-y-1.5 rounded-2xl bg-muted/50 p-4 text-sm">
    {filas.map(([etiqueta, valor, clase]) => (
      <div key={etiqueta} className="flex justify-between gap-3">
        <span className="text-muted-foreground">{etiqueta}</span>
        <span className={cn("font-semibold", clase)}>{valor}</span>
      </div>
    ))}
  </div>
);

const nombreConejo = (id: string, c?: Conejo) => (c?.nombre ? `${c.nombre} (${id})` : id);

/* ───────── Registrar abono ───────── */

function DialogoAbono({ conejo, reserva, onCerrar, onListo }: { conejo: Conejo; reserva?: ReservaVenta; onCerrar: () => void; onListo: () => void }) {
  const hoy = hoyISO();
  const minima = fechaMinimaEntrega(conejo);
  const precioInicial = precioDe(conejo);
  const [nombre, setNombre] = useState(reserva?.nombre ?? "");
  const [telefono, setTelefono] = useState(reserva?.telefono ?? "");
  const [precio, setPrecio] = useState(String(precioInicial));
  const [abono, setAbono] = useState(String(Math.round(precioInicial / 2)));
  const [fechaAbono, setFechaAbono] = useState(hoy);
  const [fechaEntrega, setFechaEntrega] = useState(minima && minima > hoy ? minima : hoy);
  const [notas, setNotas] = useState(reserva?.notas ?? "");
  const [guardando, setGuardando] = useState(false);

  const precioNum = Number(precio) || 0;
  const abonoNum = Number(abono) || 0;
  const edadEseDia = minima ? diasEntre(convertDMYToYMD(conejo.fechaNacimiento), fechaEntrega) : null;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await accionVenta("abonar", {
        reservaId: reserva?.id ?? null, conejoId: conejo.id, nombre, telefono,
        precio: precioNum, montoAbono: abonoNum, fechaAbono, fechaEntrega, notas,
      });
      toast.success(`Abono registrado: entrega ${fechaCorta(fechaEntrega)}`);
      onListo();
    } catch (err: any) {
      toast.error(err.message);
      setGuardando(false);
    }
  };

  const atajos: [string, string][] = [
    ["Hoy", hoy],
    ["En 1 semana", sumarDias(hoy, 7)],
    ...(minima && minima > hoy ? [[`Con edad (${fechaCorta(minima)})`, minima] as [string, string]] : []),
  ];

  return (
    <Marco titulo="Registrar abono" subtitulo={`${nombreConejo(conejo.id, conejo)}${reserva ? ` · código ${reserva.codigo}` : " · venta registrada a mano"}`} onCerrar={onCerrar}>
      <form onSubmit={guardar}>
        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Etiqueta htmlFor="v-nombre" requerido>Cliente</Etiqueta>
              <input id="v-nombre" className={campoSuave} value={nombre} maxLength={60} required onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div>
              <Etiqueta htmlFor="v-tel">Teléfono / WhatsApp</Etiqueta>
              <input id="v-tel" className={campoSuave} value={telefono} maxLength={30} inputMode="tel" placeholder="9 1234 5678" onChange={(e) => setTelefono(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Etiqueta htmlFor="v-precio" requerido>Precio acordado</Etiqueta>
              <input id="v-precio" type="number" min={1} className={campoSuave} value={precio} onChange={(e) => setPrecio(e.target.value)} required />
            </div>
            <div>
              <Etiqueta htmlFor="v-abono" requerido>Abono recibido</Etiqueta>
              <input id="v-abono" type="number" min={0} max={precioNum || undefined} className={campoSuave} value={abono} onChange={(e) => setAbono(e.target.value)} required />
            </div>
            <div>
              <Etiqueta htmlFor="v-fabono">Fecha del abono</Etiqueta>
              <input id="v-fabono" type="date" className={campoSuave} value={fechaAbono} max={hoy} onChange={(e) => setFechaAbono(e.target.value)} required />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">Saldo a cobrar el día de la entrega: <b className="text-foreground">{formatoCLP(Math.max(0, precioNum - abonoNum))}</b></p>

          <div>
            <Etiqueta htmlFor="v-fentrega" requerido>Fecha de entrega acordada</Etiqueta>
            <div className="flex flex-wrap items-center gap-2">
              <input id="v-fentrega" type="date" className={cn(campoSuave, "w-auto")} value={fechaEntrega} onChange={(e) => setFechaEntrega(e.target.value)} required />
              {atajos.map(([etq, fecha]) => (
                <button
                  key={etq} type="button" onClick={() => setFechaEntrega(fecha)}
                  className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                    fechaEntrega === fecha ? "border-violet-500 bg-violet-500 text-white" : "border-border hover:border-violet-300")}
                >
                  {etq}
                </button>
              ))}
            </div>
          </div>
          {fechaEntrega < hoy && <Aviso>La fecha de entrega ya pasó.</Aviso>}
          {minima && fechaEntrega < minima && (
            <Aviso>
              Ese día tendrá {edadEseDia} días. La entrega habitual es desde los {DIAS_ENTREGA} días ({fechaCorta(minima)}).
            </Aviso>
          )}

          <div>
            <Etiqueta htmlFor="v-notas">Notas</Etiqueta>
            <textarea id="v-notas" rows={2} maxLength={500} className={textareaSuave} value={notas} placeholder="Ej: entrega en el punto gratis, paga el saldo en efectivo" onChange={(e) => setNotas(e.target.value)} />
          </div>
        </div>
        <Pie guardando={guardando} texto="Guardar abono" onCerrar={onCerrar} />
      </form>
    </Marco>
  );
}

/* ───────── Entregar (pago total) ───────── */

function DialogoEntrega({ reserva, conejo, onCerrar, onListo }: { reserva: ReservaVenta; conejo?: Conejo; onCerrar: () => void; onListo: () => void }) {
  const precio = reserva.precio ?? (conejo ? precioDe(conejo) : 0);
  const abono = reserva.monto_abono ?? 0;
  const [saldo, setSaldo] = useState(String(Math.max(0, precio - abono)));
  const [notas, setNotas] = useState(reserva.notas ?? "");
  const [guardando, setGuardando] = useState(false);
  const saldoNum = Number(saldo) || 0;
  const faltante = precio - abono - saldoNum;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await accionVenta("entregar", { reservaId: reserva.id, montoSaldo: saldoNum, notas });
      toast.success(`${nombreConejo(reserva.conejo_id, conejo)} entregado a ${reserva.nombre} 🎉`);
      onListo();
    } catch (err: any) {
      toast.error(err.message);
      setGuardando(false);
    }
  };

  return (
    <Marco titulo="Registrar entrega" subtitulo={`${nombreConejo(reserva.conejo_id, conejo)} · ${reserva.nombre}`} onCerrar={onCerrar}>
      <form onSubmit={guardar}>
        <div className="space-y-4 p-5">
          <Resumen filas={[
            ["Precio acordado", formatoCLP(precio)],
            ["Abono recibido", reserva.estado === "activa" ? "Sin abono registrado" : formatoCLP(abono)],
            ["Saldo pendiente", formatoCLP(Math.max(0, precio - abono)), "text-violet-700 dark:text-violet-300"],
          ]} />
          <div>
            <Etiqueta htmlFor="v-saldo" requerido>Monto recibido hoy</Etiqueta>
            <input id="v-saldo" type="number" min={0} className={campoSuave} value={saldo} onChange={(e) => setSaldo(e.target.value)} required />
          </div>
          {faltante > 0 && <Aviso>Quedarían {formatoCLP(faltante)} sin cobrar. Anótalo en las notas si es un acuerdo.</Aviso>}
          <div>
            <Etiqueta htmlFor="v-notas2">Notas</Etiqueta>
            <textarea id="v-notas2" rows={2} maxLength={500} className={textareaSuave} value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">El conejito pasará a «No disponible» en el catálogo.</p>
        </div>
        <Pie guardando={guardando} texto="Marcar entregado" onCerrar={onCerrar} />
      </form>
    </Marco>
  );
}

/* ───────── Reagendar ───────── */

function DialogoReagendar({ reserva, conejo, onCerrar, onListo }: { reserva: ReservaVenta; conejo?: Conejo; onCerrar: () => void; onListo: () => void }) {
  const hoy = hoyISO();
  const [fecha, setFecha] = useState(reserva.fecha_entrega && reserva.fecha_entrega >= hoy ? reserva.fecha_entrega : hoy);
  const [notas, setNotas] = useState(reserva.notas ?? "");
  const [guardando, setGuardando] = useState(false);
  const minima = fechaMinimaEntrega(conejo);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await accionVenta("reagendar", { reservaId: reserva.id, fechaEntrega: fecha, notas });
      toast.success(`Entrega movida al ${fechaCorta(fecha)}`);
      onListo();
    } catch (err: any) {
      toast.error(err.message);
      setGuardando(false);
    }
  };

  return (
    <Marco titulo="Cambiar fecha de entrega" subtitulo={`${nombreConejo(reserva.conejo_id, conejo)} · ${reserva.nombre}`} onCerrar={onCerrar}>
      <form onSubmit={guardar}>
        <div className="space-y-4 p-5">
          {reserva.fecha_entrega && <p className="text-sm text-muted-foreground">Fecha actual: <b className="text-foreground">{fechaCorta(reserva.fecha_entrega)}</b></p>}
          <div>
            <Etiqueta htmlFor="v-fnueva" requerido>Nueva fecha</Etiqueta>
            <input id="v-fnueva" type="date" className={campoSuave} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </div>
          {minima && fecha < minima && <Aviso>La entrega habitual es desde el {fechaCorta(minima)} ({DIAS_ENTREGA} días de edad).</Aviso>}
          <div>
            <Etiqueta htmlFor="v-notas3">Notas</Etiqueta>
            <textarea id="v-notas3" rows={2} maxLength={500} className={textareaSuave} value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
        </div>
        <Pie guardando={guardando} texto="Guardar fecha" onCerrar={onCerrar} />
      </form>
    </Marco>
  );
}

/* ───────── Cancelar ───────── */

function DialogoCancelar({ reserva, conejo, onCerrar, onListo }: { reserva: ReservaVenta; conejo?: Conejo; onCerrar: () => void; onListo: () => void }) {
  const conAbono = reserva.estado === "abonada";
  const [destino, setDestino] = useState<string>("");
  const [notas, setNotas] = useState(reserva.notas ?? "");
  const [guardando, setGuardando] = useState(false);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (conAbono && !destino) { toast.error("Indica qué pasa con el abono"); return; }
    setGuardando(true);
    try {
      await accionVenta("cancelar", { reservaId: reserva.id, abonoDestino: conAbono ? destino : undefined, notas });
      toast.success(`Reserva cancelada: ${nombreConejo(reserva.conejo_id, conejo)} vuelve a estar disponible`);
      onListo();
    } catch (err: any) {
      toast.error(err.message);
      setGuardando(false);
    }
  };

  return (
    <Marco titulo="Cancelar reserva" subtitulo={`${nombreConejo(reserva.conejo_id, conejo)} · ${reserva.nombre}`} onCerrar={onCerrar}>
      <form onSubmit={guardar}>
        <div className="space-y-4 p-5">
          {conAbono && (
            <div>
              <Etiqueta requerido>¿Qué pasa con el abono de {formatoCLP(reserva.monto_abono ?? 0)}?</Etiqueta>
              <Pastillas
                opciones={DESTINOS_ABONO.map((d) => ({ value: d.value as string, label: d.label }))}
                valor={destino}
                onChange={setDestino}
              />
            </div>
          )}
          <div>
            <Etiqueta htmlFor="v-motivo">Motivo / notas</Etiqueta>
            <textarea id="v-motivo" rows={2} maxLength={500} className={textareaSuave} value={notas} placeholder="Ej: no respondió, se arrepintió" onChange={(e) => setNotas(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground">El conejito vuelve a estar disponible en el catálogo.</p>
        </div>
        <Pie guardando={guardando} texto="Cancelar reserva" onCerrar={onCerrar} peligro />
      </form>
    </Marco>
  );
}

export default function DialogoVenta({ dialogo, onCerrar, onListo }: { dialogo: Dialogo | null; onCerrar: () => void; onListo: () => void }) {
  if (!dialogo) return null;
  const props = { onCerrar, onListo };
  switch (dialogo.tipo) {
    case "abonar": return <DialogoAbono conejo={dialogo.conejo} reserva={dialogo.reserva} {...props} />;
    case "entregar": return <DialogoEntrega reserva={dialogo.reserva} conejo={dialogo.conejo} {...props} />;
    case "reagendar": return <DialogoReagendar reserva={dialogo.reserva} conejo={dialogo.conejo} {...props} />;
    case "cancelar": return <DialogoCancelar reserva={dialogo.reserva} conejo={dialogo.conejo} {...props} />;
  }
}
