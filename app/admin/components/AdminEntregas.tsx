"use client";
/**
 * Seguimiento de cada venta después del apartado: quién abonó, cuánto falta
 * cobrar y cuándo se entrega. Ordenado por urgencia: vencidas, hoy, próximas.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Conejo } from "../../../lib/supabase";
import { createSupabaseBrowserClient } from "../../../lib/supabaseBrowser";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  CalendarClock, CalendarX2, ChevronDown, Clock, HandCoins, Loader2, MessageCircle, PackageCheck, Plus, Truck,
} from "lucide-react";
import { estaDisponible, reservaVigente } from "@/app/components/catalogo";
import DialogoVenta, { type Dialogo } from "./DialogoVenta";
import { diasEntre, fechaCorta, hoyISO, relativo } from "./crianza";
import { campoSuave } from "./formDesign";
import {
  COLUMNAS_RESERVA, type ReservaVenta, enlaceWhatsapp, formatoCLP, saldoDe, textoDestino,
} from "./ventas";

const plural = (n: number, palabra: string) => `${n} ${palabra}${n === 1 ? "" : "s"}`;
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

function Miniatura({ conejo }: { conejo?: Conejo }) {
  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted">
      {conejo?.fotoPrincipal && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={conejo.fotoPrincipal} alt="" className="h-full w-full object-cover" />
      )}
    </div>
  );
}

function Grupo({ titulo, icono, tono, children, cantidad }: { titulo: string; icono: ReactNode; tono: string; children: ReactNode; cantidad: number }) {
  if (cantidad === 0) return null;
  return (
    <section className="space-y-2">
      <h3 className={cn("flex items-center gap-2 text-sm font-bold uppercase tracking-wide", tono)}>
        {icono} {titulo} <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{cantidad}</span>
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function FilaReserva({
  reserva, conejo, hoy, acciones, destacado,
}: {
  reserva: ReservaVenta; conejo?: Conejo; hoy: string; acciones: ReactNode; destacado?: string;
}) {
  const wa = enlaceWhatsapp(reserva.telefono);
  const dias = reserva.fecha_entrega ? diasEntre(hoy, reserva.fecha_entrega) : null;
  return (
    <Card className={cn("overflow-hidden", destacado)}>
      <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
        <Miniatura conejo={conejo} />
        <div className="min-w-[10rem] flex-1">
          <p className="font-semibold">
            <span className="font-mono">{reserva.conejo_id}</span>
            {conejo?.nombre && <span className="ml-1.5 font-normal text-muted-foreground">{conejo.nombre}</span>}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-sm">
            <b>{reserva.nombre}</b>
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-600 hover:underline">
                <MessageCircle className="h-3.5 w-3.5" /> {reserva.telefono}
              </a>
            ) : reserva.telefono ? <span className="text-muted-foreground">{reserva.telefono}</span> : null}
            <span className="font-mono text-xs text-muted-foreground">#{reserva.codigo}</span>
          </p>
          {reserva.notas && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{reserva.notas}</p>}
        </div>

        {reserva.estado === "abonada" && reserva.fecha_entrega && (
          <div className="text-sm">
            <p className="font-semibold">{fechaCorta(reserva.fecha_entrega)}</p>
            <p className={cn("text-xs", dias !== null && dias < 0 ? "font-semibold text-red-600" : "text-muted-foreground")}>{relativo(dias ?? 0)}</p>
          </div>
        )}
        {reserva.estado === "activa" && reserva.expira && (
          <div className="text-sm">
            <p className="font-semibold">Vence {hora(reserva.expira)}</p>
            <p className="text-xs text-muted-foreground">Apartado a las {hora(reserva.created_at)}</p>
          </div>
        )}
        {reserva.estado === "abonada" && (
          <div className="text-right text-sm">
            <p className="text-xs text-muted-foreground">Abonó {formatoCLP(reserva.monto_abono ?? 0)}</p>
            <p className="font-bold text-violet-700 dark:text-violet-300">Saldo {formatoCLP(saldoDe(reserva))}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">{acciones}</div>
      </CardContent>
    </Card>
  );
}

export default function AdminEntregas({ conejos, onCambio }: { conejos: Conejo[]; onCambio: () => Promise<void> | void }) {
  const [reservas, setReservas] = useState<ReservaVenta[] | null>(null);
  const [historial, setHistorial] = useState<ReservaVenta[]>([]);
  const [verHistorial, setVerHistorial] = useState(false);
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [conejoNuevo, setConejoNuevo] = useState("");
  const hoy = hoyISO();

  const porId = useMemo(() => new Map(conejos.map((c) => [c.id, c])), [conejos]);

  const cargar = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    const hace30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [abiertas, cerradas] = await Promise.all([
      supabase.from("reservas").select(COLUMNAS_RESERVA).in("estado", ["activa", "abonada"]).order("fecha_entrega", { ascending: true }),
      supabase.from("reservas").select(COLUMNAS_RESERVA).in("estado", ["entregada", "cancelada"])
        .or(`entregado_en.gte."${hace30}",cancelado_en.gte."${hace30}"`).order("created_at", { ascending: false }).limit(50),
    ]);
    if (abiertas.error) {
      console.error(abiertas.error.message);
      setReservas([]);
      return;
    }
    setReservas((abiertas.data || []) as ReservaVenta[]);
    setHistorial((cerradas.data || []) as ReservaVenta[]);
  }, []);

  // Se recarga cuando cambian los conejos (tiempo real: reservas desde el catálogo)
  useEffect(() => { cargar(); }, [cargar, conejos]);

  const listo = async () => {
    setDialogo(null);
    await onCambio();
    await cargar();
  };

  if (reservas === null) {
    return <div className="flex items-center gap-2 py-16 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando entregas...</div>;
  }

  const ahora = Date.now();
  const abonadas = reservas.filter((r) => r.estado === "abonada");
  const vencidas = abonadas.filter((r) => r.fecha_entrega && r.fecha_entrega < hoy);
  const deHoy = abonadas.filter((r) => r.fecha_entrega === hoy);
  const proximas = abonadas.filter((r) => !r.fecha_entrega || r.fecha_entrega > hoy);
  const apartados = reservas.filter((r) => r.estado === "activa" && r.expira && new Date(r.expira).getTime() > ahora);
  const conReserva = new Set(reservas.filter((r) => r.estado === "abonada" || apartados.includes(r)).map((r) => r.conejo_id));
  // Marcados "Reservado" a mano sin datos del cliente
  const sinDatos = conejos.filter((c) => reservaVigente(c) && !c.reservadoHasta && !conReserva.has(c.id));
  const porCobrar = abonadas.reduce((n, r) => n + saldoDe(r), 0);
  const vendibles = conejos.filter((c) => estaDisponible(c) || (reservaVigente(c) && !c.reservadoHasta && !conReserva.has(c.id)));

  const botonesAbonada = (r: ReservaVenta) => {
    const conejo = porId.get(r.conejo_id);
    return (
      <>
        <Button size="sm" onClick={() => setDialogo({ tipo: "entregar", reserva: r, conejo })} className="bg-emerald-600 text-white hover:bg-emerald-700">
          <PackageCheck className="mr-1.5 h-4 w-4" /> Entregar
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialogo({ tipo: "reagendar", reserva: r, conejo })}>
          <CalendarClock className="mr-1.5 h-4 w-4" /> Cambiar fecha
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setDialogo({ tipo: "cancelar", reserva: r, conejo })} className="text-muted-foreground hover:text-destructive">
          Cancelar
        </Button>
      </>
    );
  };

  const nada = abonadas.length + apartados.length + sinDatos.length === 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Entregas</h1>
          <p className="text-sm text-muted-foreground">Abonos, saldos y fechas de entrega acordadas con cada cliente.</p>
        </div>
        <Button onClick={() => setEligiendo((v) => !v)} className="rounded-full bg-violet-600 text-white hover:bg-violet-700">
          <Plus className="mr-1.5 h-4 w-4" /> Registrar venta
        </Button>
      </div>

      {eligiendo && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-3 p-4">
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="conejo-venta" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Conejito vendido por WhatsApp o en persona
              </label>
              <select id="conejo-venta" className={campoSuave} value={conejoNuevo} onChange={(e) => setConejoNuevo(e.target.value)}>
                <option value="">Elige un conejito disponible…</option>
                {vendibles.map((c) => (
                  <option key={c.id} value={c.id}>{c.id}{c.nombre ? ` · ${c.nombre}` : ""} · {c.raza} · {c.sexo}</option>
                ))}
              </select>
            </div>
            <Button
              disabled={!conejoNuevo}
              onClick={() => {
                const conejo = porId.get(conejoNuevo);
                if (conejo) { setDialogo({ tipo: "abonar", conejo }); setEligiendo(false); setConejoNuevo(""); }
              }}
            >
              <HandCoins className="mr-1.5 h-4 w-4" /> Registrar abono
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { etiqueta: "Entregas hoy", valor: String(deHoy.length), icono: <Truck className="h-5 w-5" />, tono: "text-violet-600" },
          { etiqueta: "Entregas atrasadas", valor: String(vencidas.length), icono: <CalendarX2 className="h-5 w-5" />, tono: vencidas.length ? "text-red-600" : "text-muted-foreground" },
          { etiqueta: "Saldo por cobrar", valor: formatoCLP(porCobrar), icono: <HandCoins className="h-5 w-5" />, tono: "text-emerald-600" },
        ].map((t) => (
          <Card key={t.etiqueta}>
            <CardContent className="flex items-center gap-3 p-4">
              <span className={t.tono}>{t.icono}</span>
              <div>
                <p className="text-xs text-muted-foreground">{t.etiqueta}</p>
                <p className="text-xl font-bold">{t.valor}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {nada && (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No hay reservas ni entregas pendientes.</CardContent></Card>
      )}

      <Grupo titulo="Atrasadas" icono={<CalendarX2 className="h-4 w-4" />} tono="text-red-600" cantidad={vencidas.length}>
        {vencidas.map((r) => (
          <FilaReserva key={r.id} reserva={r} conejo={porId.get(r.conejo_id)} hoy={hoy} acciones={botonesAbonada(r)} destacado="border-red-300 dark:border-red-800" />
        ))}
      </Grupo>

      <Grupo titulo="Hoy" icono={<Truck className="h-4 w-4" />} tono="text-violet-600" cantidad={deHoy.length}>
        {deHoy.map((r) => (
          <FilaReserva key={r.id} reserva={r} conejo={porId.get(r.conejo_id)} hoy={hoy} acciones={botonesAbonada(r)} destacado="border-violet-300 dark:border-violet-700" />
        ))}
      </Grupo>

      <Grupo titulo="Esperando abono (apartados del catálogo)" icono={<Clock className="h-4 w-4" />} tono="text-amber-600" cantidad={apartados.length}>
        {apartados.map((r) => {
          const conejo = porId.get(r.conejo_id);
          return (
            <FilaReserva
              key={r.id} reserva={r} conejo={conejo} hoy={hoy}
              acciones={
                <>
                  {conejo && (
                    <Button size="sm" onClick={() => setDialogo({ tipo: "abonar", conejo, reserva: r })}>
                      <HandCoins className="mr-1.5 h-4 w-4" /> Registrar abono
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setDialogo({ tipo: "cancelar", reserva: r, conejo })} className="text-muted-foreground hover:text-destructive">
                    Liberar
                  </Button>
                </>
              }
            />
          );
        })}
      </Grupo>

      <Grupo titulo="Próximas entregas" icono={<CalendarClock className="h-4 w-4" />} tono="text-foreground" cantidad={proximas.length}>
        {proximas.map((r) => (
          <FilaReserva key={r.id} reserva={r} conejo={porId.get(r.conejo_id)} hoy={hoy} acciones={botonesAbonada(r)} />
        ))}
      </Grupo>

      <Grupo titulo="Reservados a mano, sin datos del cliente" icono={<Clock className="h-4 w-4" />} tono="text-muted-foreground" cantidad={sinDatos.length}>
        {sinDatos.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex flex-wrap items-center gap-4 p-3">
              <Miniatura conejo={c} />
              <p className="flex-1 font-semibold"><span className="font-mono">{c.id}</span>{c.nombre && <span className="ml-1.5 font-normal text-muted-foreground">{c.nombre}</span>}</p>
              {(() => {
                // Apartado del catálogo que quedó "sin vencimiento" con el botón anterior
                const r = reservas.find((x) => x.conejo_id === c.id && x.estado === "activa");
                return r ? <span className="text-sm text-muted-foreground">{r.nombre} · #{r.codigo}</span> : null;
              })()}
              <Button size="sm" onClick={() => setDialogo({ tipo: "abonar", conejo: c, reserva: reservas.find((x) => x.conejo_id === c.id && x.estado === "activa") })}>
                <HandCoins className="mr-1.5 h-4 w-4" /> Registrar abono
              </Button>
            </CardContent>
          </Card>
        ))}
      </Grupo>

      {historial.length > 0 && (
        <section>
          <button type="button" onClick={() => setVerHistorial((v) => !v)} className="flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
            <ChevronDown className={cn("h-4 w-4 transition-transform", verHistorial && "rotate-180")} />
            Últimos 30 días: {plural(historial.filter((r) => r.estado === "entregada").length, "entregada")}, {plural(historial.filter((r) => r.estado === "cancelada").length, "cancelada")}
          </button>
          {verHistorial && (
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr><th className="px-3 py-2">Conejito</th><th className="px-3 py-2">Cliente</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Fecha</th><th className="px-3 py-2 text-right">Cobrado</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {historial.map((r) => {
                    const fecha = r.estado === "entregada" ? r.entregado_en : r.cancelado_en;
                    return (
                      <tr key={r.id}>
                        <td className="px-3 py-2 font-mono">{r.conejo_id}</td>
                        <td className="px-3 py-2">{r.nombre}</td>
                        <td className="px-3 py-2">
                          {r.estado === "entregada"
                            ? <span className="font-semibold text-emerald-600">Entregado</span>
                            : <span className="text-muted-foreground">Cancelada{r.abono_destino ? ` · abono: ${textoDestino(r.abono_destino).toLowerCase()}` : ""}</span>}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{fecha ? fechaCorta(fecha.slice(0, 10)) : "—"}</td>
                        <td className="px-3 py-2 text-right">
                          {r.estado === "entregada" ? formatoCLP((r.monto_abono ?? 0) + (r.monto_saldo_pagado ?? 0)) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <DialogoVenta dialogo={dialogo} onCerrar={() => setDialogo(null)} onListo={listo} />
    </div>
  );
}
