"use client";
/**
 * Reservas hechas desde el catálogo: quién apartó cada conejito, con qué código
 * y cuándo vence. Desde aquí se confirma la venta o se libera el conejito.
 */
import { useEffect, useState } from "react";
import { Conejo } from "../../../lib/supabase";
import { createSupabaseBrowserClient } from "../../../lib/supabaseBrowser";
import { reservaVigente } from "@/app/components/catalogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, HandCoins, Loader2, Undo2 } from "lucide-react";
import DialogoVenta, { type Dialogo } from "./DialogoVenta";
import { COLUMNAS_RESERVA, type ReservaVenta } from "./ventas";


const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

function minutosRestantes(iso: string, ahora: number) {
  return Math.max(0, Math.round((new Date(iso).getTime() - ahora) / 60000));
}

/** Etiqueta de estado de un conejito, también usada en la tabla y en móvil */
export function EstadoBadge({ conejo, className }: { conejo: Conejo; className?: string }) {
  if (conejo.disponibilidad === "Reservado") {
    return reservaVigente(conejo) ? (
      <Badge className={`bg-amber-500 text-white hover:bg-amber-500 ${className ?? ""}`}>Reservado</Badge>
    ) : (
      <Badge variant="default" className={className} title="El apartado venció: vuelve a estar disponible">
        Disponible (venció)
      </Badge>
    );
  }
  return (
    <Badge variant={conejo.disponibilidad === "Disponible" ? "default" : "destructive"} className={className}>
      {conejo.disponibilidad}
    </Badge>
  );
}

export default function AdminReservas({
  conejos, onCambiar, onRecargar,
}: {
  conejos: Conejo[];
  onCambiar: (id: string, disponibilidad: string) => Promise<void>;
  onRecargar: () => Promise<void> | void;
}) {
  const [reservas, setReservas] = useState<Record<string, ReservaVenta>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);

  // Solo los apartados del catálogo que esperan abono (con vencimiento).
  // Lo que ya tiene abono se sigue en la sección Entregas.
  const reservados = conejos.filter((c) => reservaVigente(c, ahora) && c.reservadoHasta);
  const firma = reservados.map((c) => `${c.id}|${c.reservadoHasta}`).join(",");

  // Datos del cliente (tabla privada "reservas", solo lectura para el admin)
  useEffect(() => {
    const ids = firma ? firma.split(",").map((s) => s.split("|")[0]) : [];
    if (ids.length === 0) { setReservas({}); return; }
    createSupabaseBrowserClient()
      .from("reservas")
      .select(COLUMNAS_RESERVA)
      .in("conejo_id", ids)
      .eq("estado", "activa")
      .then(({ data, error }) => {
        if (error) { console.error("Error al cargar reservas:", error.message); return; }
        setReservas(Object.fromEntries(((data || []) as ReservaVenta[]).map((r) => [r.conejo_id, r])));
      });
  }, [firma]);

  // Cuenta regresiva de los apartados
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (reservados.length === 0 && !dialogo) return null;

  const liberar = async (id: string) => {
    setOcupado(id);
    try { await onCambiar(id, "Disponible"); } finally { setOcupado(null); }
  };

  return (
    <Card className="mb-4 border-amber-300 bg-amber-50/60 dark:border-amber-700 dark:bg-amber-950/20">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Clock className="h-5 w-5 text-amber-600" />
          <h3 className="font-bold">
            {reservados.length === 1 ? "1 apartado esperando abono" : `${reservados.length} apartados esperando abono`}
          </h3>
          <span className="text-xs text-muted-foreground">Registra el abono cuando lo recibas, o libéralo. Después se sigue en Entregas.</span>
        </div>
        <ul className="divide-y divide-amber-200 dark:divide-amber-900">
          {reservados.map((c) => {
            const r = reservas[c.id];
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    <span className="font-mono">{c.id}</span>
                    {c.nombre && <span className="ml-1.5 font-normal text-muted-foreground">{c.nombre}</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {r && (
                      <>
                        <b className="text-foreground">{r.nombre}</b> · código <b className="font-mono text-foreground">{r.codigo}</b> ·
                        reservó a las {hora(r.created_at)} ·{" "}
                      </>
                    )}
                    vence a las {hora(c.reservadoHasta!)}{" "}
                    <span className="text-amber-700 dark:text-amber-400">({minutosRestantes(c.reservadoHasta!, ahora)} min)</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" disabled={!r || ocupado === c.id} onClick={() => r && setDialogo({ tipo: "abonar", conejo: c, reserva: r })} className="bg-emerald-600 text-white hover:bg-emerald-700">
                    <HandCoins className="mr-1.5 h-4 w-4" /> Registrar abono
                  </Button>
                  <Button size="sm" variant="outline" disabled={ocupado === c.id} onClick={() => liberar(c.id)}>
                    {ocupado === c.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Undo2 className="mr-1.5 h-4 w-4" />} Liberar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <DialogoVenta dialogo={dialogo} onCerrar={() => setDialogo(null)} onListo={async () => { setDialogo(null); await onRecargar(); }} />
    </Card>
  );
}
