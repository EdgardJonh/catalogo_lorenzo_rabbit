"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect, useMemo, useCallback } from "react";
import { Parto, Cruza, Conejo } from "../../../lib/supabase";
import CruzaPicker from "./CruzaPicker";
import CalendarioFecha from "./CalendarioFecha";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Minus, Plus, CalendarDays, NotebookPen, Baby } from "lucide-react";
import { cn } from "@/lib/utils";
import { EncabezadoFormulario, Seccion, PieFormulario, textareaSuave, convertDMYToYMD, aDMY } from "./formDesign";

interface AdminPartoFormProps {
  parto: Parto | null;
  cruzas: Cruza[];
  conejos: Conejo[];
  partos: Parto[];
  onSave: () => void;
  onCancel: () => void;
}

/** Tarjeta de color con un contador grande y botones − / + */
function TarjetaContador({
  titulo, valor, onChange, degradado, max,
}: { titulo: string; valor: string; onChange: (v: string) => void; degradado: string; max?: number }) {
  const n = valor === "" ? 0 : Number(valor);
  const cambiar = (delta: number) => {
    let v = Math.max(0, n + delta);
    if (max !== undefined) v = Math.min(v, max);
    onChange(String(v));
  };
  return (
    <div className={cn("relative overflow-hidden rounded-2xl p-4 text-white shadow-md", degradado)}>
      {/* Formas decorativas, como las colinas de las tarjetas de referencia */}
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-6 h-28 w-28 rounded-full bg-white/15" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-14 left-6 h-24 w-40 rounded-full bg-white/10" />

      <p className="relative text-xs font-semibold uppercase tracking-wide text-white/80">{titulo}</p>
      <div className="relative mt-2 flex items-center justify-between gap-2">
        <button type="button" onClick={() => cambiar(-1)} title="Restar"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 hover:bg-white/30">
          <Minus className="h-4 w-4" />
        </button>
        <input
          type="number" min={0} inputMode="numeric"
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          aria-label={titulo}
          className="w-16 bg-transparent text-center text-4xl font-extrabold text-white placeholder:text-white/50 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" onClick={() => cambiar(1)} title="Sumar"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 hover:bg-white/30">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function AdminPartoForm({ parto, cruzas, conejos, partos, onSave, onCancel }: AdminPartoFormProps) {
  const [formData, setFormData] = useState({ id: "", idCruza: "", fechaParto: "", gazaposTotales: "", gazaposVivos: "", observaciones: "" });
  const conejosMap = useMemo(() => new Map(conejos.map((c) => [c.id, c])), [conejos]);

  // Pendiente = cruza no cancelada que aún no tiene parto registrado.
  // Al editar, la cruza de este parto sigue contando como pendiente.
  const cruzasConParto = useMemo(
    () => new Set(partos.filter((p) => p.id !== parto?.id).map((p) => p.idCruza)),
    [partos, parto]
  );
  const esPendiente = useCallback(
    (c: Cruza) => c.estado !== "cancelada" && !cruzasConParto.has(c.id),
    [cruzasConParto]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (parto) {
      setFormData({
        id: parto.id, idCruza: parto.idCruza,
        fechaParto: convertDMYToYMD(parto.fechaParto),
        gazaposTotales: parto.gazaposTotales?.toString() || "",
        gazaposVivos: parto.gazaposVivos?.toString() || "",
        observaciones: parto.observaciones || "",
      });
    } else {
      setFormData({ id: `PARTO${Math.floor(Math.random() * 9000) + 1000}`, idCruza: "", fechaParto: "", gazaposTotales: "", gazaposVivos: "", observaciones: "" });
    }
  }, [parto]);

  const set = (field: string, value: string | null) => setFormData((prev) => ({ ...prev, [field]: value ?? "" }));

  const cruzaElegida = cruzas.find((c) => c.id === formData.idCruza) ?? null;
  const fechaEsperada = cruzaElegida?.fechaPartoEsperado ? convertDMYToYMD(cruzaElegida.fechaPartoEsperado) : null;

  const totales = formData.gazaposTotales === "" ? null : Number(formData.gazaposTotales);
  const vivos = formData.gazaposVivos === "" ? null : Number(formData.gazaposVivos);
  const supervivencia = totales && vivos !== null ? Math.round((vivos / totales) * 100) : null;
  const vivosExcedenTotales = totales !== null && vivos !== null && vivos > totales;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.idCruza) { setError("Debes seleccionar una cruza"); return; }
    if (!formData.fechaParto) { setError("La fecha de parto es requerida"); return; }
    if (vivosExcedenTotales) { setError("Los gazapos vivos no pueden ser más que los totales"); return; }
    setLoading(true);
    try {
      const res = await adminFetch("/api/partos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: formData.id, idCruza: formData.idCruza, fechaParto: formData.fechaParto,
          gazaposTotales: formData.gazaposTotales ? parseInt(formData.gazaposTotales, 10) : null,
          gazaposVivos: formData.gazaposVivos ? parseInt(formData.gazaposVivos, 10) : null,
          observaciones: formData.observaciones || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error al guardar el parto");
      onSave();
    } catch (err: any) {
      setError(err.message || "Error al guardar el parto");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <EncabezadoFormulario
        titulo={parto ? "Editar Parto" : "Nuevo Parto"}
        id={formData.id}
        onIdChange={(v) => set("id", v)}
        idEditable={!parto}
        onCancel={onCancel}
      />
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Cruza (izquierda) + calendario (derecha) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Seccion titulo="Cruza" requerido className="lg:col-span-3">
              <CruzaPicker
                modo="lista"
                cruzas={cruzas}
                conejosMap={conejosMap}
                value={formData.idCruza}
                onChange={(id) => set("idCruza", id)}
                esPendiente={esPendiente}
                etiquetaPendientes="Sin parto"
              />
            </Seccion>

            <Seccion titulo="Fecha de parto" icono={<CalendarDays />} requerido panel className="lg:col-span-2">
              <CalendarioFecha
                value={formData.fechaParto}
                onChange={(iso) => set("fechaParto", iso)}
                fechaSugerida={fechaEsperada}
                etiquetaSugerida="Parto esperado"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
                <span className="text-muted-foreground">
                  {formData.fechaParto
                    ? <>Elegida: <span className="font-semibold text-foreground">{aDMY(formData.fechaParto)}</span></>
                    : "Toca un día para elegirlo"}
                </span>
                {fechaEsperada && fechaEsperada !== formData.fechaParto && (
                  <button type="button" onClick={() => set("fechaParto", fechaEsperada)}
                    className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-200">
                    Usar parto esperado ({aDMY(fechaEsperada)})
                  </button>
                )}
              </div>
            </Seccion>
          </div>

          {/* Gazapos: tarjetas de color */}
          <Seccion titulo="Gazapos" icono={<Baby />}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <TarjetaContador
                titulo="Totales"
                valor={formData.gazaposTotales}
                onChange={(v) => set("gazaposTotales", v)}
                degradado="bg-gradient-to-br from-violet-500 to-fuchsia-500"
              />
              <TarjetaContador
                titulo="Vivos"
                valor={formData.gazaposVivos}
                onChange={(v) => set("gazaposVivos", v)}
                max={totales ?? undefined}
                degradado="bg-gradient-to-br from-sky-500 to-emerald-500"
              />
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-400 to-rose-400 p-4 text-white shadow-md">
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-6 h-28 w-28 rounded-full bg-white/15" />
                <span aria-hidden="true" className="pointer-events-none absolute -bottom-14 left-6 h-24 w-40 rounded-full bg-white/10" />
                <p className="relative text-xs font-semibold uppercase tracking-wide text-white/80">Supervivencia</p>
                <p className="relative mt-2 text-center text-4xl font-extrabold">
                  {supervivencia !== null && !vivosExcedenTotales ? `${supervivencia}%` : "—"}
                </p>
              </div>
            </div>
            {vivosExcedenTotales && (
              <p className="mt-2 text-xs text-destructive">Los gazapos vivos no pueden ser más que los totales.</p>
            )}
          </Seccion>

          <Seccion titulo="Observaciones" icono={<NotebookPen />}>
            <textarea
              id="observaciones"
              value={formData.observaciones}
              onChange={(e) => set("observaciones", e.target.value)}
              rows={3}
              placeholder="Notas sobre este parto..."
              className={textareaSuave}
            />
          </Seccion>

          <PieFormulario guardando={loading} textoGuardar="Guardar Parto" onCancel={onCancel} />
        </form>
      </CardContent>
    </Card>
  );
}
