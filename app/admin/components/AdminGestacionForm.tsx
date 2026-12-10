"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect, useMemo, useCallback } from "react";
import { Gestacion, Cruza, Conejo } from "../../../lib/supabase";
import CruzaPicker from "./CruzaPicker";
import { CalendarioVariasFechas } from "./CalendarioFecha";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CalendarDays, NotebookPen, Sparkles } from "lucide-react";
import {
  EncabezadoFormulario, Seccion, PieFormulario, textareaSuave,
  convertDMYToYMD, sumarDias,
} from "./formDesign";

interface AdminGestacionFormProps {
  gestacion: Gestacion | null;
  cruzas: Cruza[];
  conejos: Conejo[];
  gestaciones: Gestacion[];
  onSave: () => void;
  onCancel: () => void;
}

/** Días desde la cruza para sugerir fechas (gestación promedio de una coneja) */
const DIAS_NIDAL = 28;
const DIAS_PARTO = 31;

export default function AdminGestacionForm({ gestacion, cruzas, conejos, gestaciones, onSave, onCancel }: AdminGestacionFormProps) {
  const [formData, setFormData] = useState({ id: "", idCruza: "", fechaColocarNidal: "", fechaEstimadaParto: "", observaciones: "" });
  const conejosMap = useMemo(() => new Map(conejos.map((c) => [c.id, c])), [conejos]);

  // Pendiente = cruza activa (no completada ni cancelada) que aún no tiene gestación.
  // Al editar, la cruza de esta gestación sigue contando como pendiente.
  const cruzasConGestacion = useMemo(
    () => new Set(gestaciones.filter((g) => g.id !== gestacion?.id).map((g) => g.idCruza)),
    [gestaciones, gestacion]
  );
  const esPendiente = useCallback(
    (c: Cruza) => c.estado !== "cancelada" && c.estado !== "completada" && !cruzasConGestacion.has(c.id),
    [cruzasConGestacion]
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (gestacion) {
      setFormData({
        id: gestacion.id, idCruza: gestacion.idCruza,
        fechaColocarNidal: gestacion.fechaColocarNidal ? convertDMYToYMD(gestacion.fechaColocarNidal) : "",
        fechaEstimadaParto: gestacion.fechaEstimadaParto ? convertDMYToYMD(gestacion.fechaEstimadaParto) : "",
        observaciones: gestacion.observaciones || "",
      });
    } else {
      setFormData({ id: `GEST${Math.floor(Math.random() * 9000) + 1000}`, idCruza: "", fechaColocarNidal: "", fechaEstimadaParto: "", observaciones: "" });
    }
  }, [gestacion]);

  const set = (field: string, value: string | null) => setFormData((prev) => ({ ...prev, [field]: value ?? "" }));

  const cruzaElegida = cruzas.find((c) => c.id === formData.idCruza) ?? null;
  const fechaCruza = cruzaElegida?.fechaCruza ? convertDMYToYMD(cruzaElegida.fechaCruza) : null;
  const sugerencia = fechaCruza
    ? { nidal: sumarDias(fechaCruza, DIAS_NIDAL), parto: sumarDias(fechaCruza, DIAS_PARTO) }
    : null;
  const sugerenciaAplicada = sugerencia
    && formData.fechaColocarNidal === sugerencia.nidal
    && formData.fechaEstimadaParto === sugerencia.parto;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.idCruza) { setError("Debes seleccionar una cruza"); return; }
    setLoading(true);
    try {
      const res = await adminFetch("/api/gestaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: formData.id, idCruza: formData.idCruza,
          fechaColocarNidal: formData.fechaColocarNidal || null,
          fechaEstimadaParto: formData.fechaEstimadaParto || null,
          observaciones: formData.observaciones || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error al guardar la gestación");
      onSave();
    } catch (err: any) {
      setError(err.message || "Error al guardar la gestación");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <EncabezadoFormulario
        titulo={gestacion ? "Editar Gestación" : "Nueva Gestación"}
        id={formData.id}
        onIdChange={(v) => set("id", v)}
        idEditable={!gestacion}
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

          {/* Cruza (izquierda) + fechas (derecha) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Seccion titulo="Cruza" requerido className="lg:col-span-3">
              <CruzaPicker
                modo="lista"
                cruzas={cruzas}
                conejosMap={conejosMap}
                value={formData.idCruza}
                onChange={(id) => set("idCruza", id)}
                esPendiente={esPendiente}
                etiquetaPendientes="Sin gestación"
              />
            </Seccion>

            <Seccion titulo="Fechas" icono={<CalendarDays />} panel className="lg:col-span-2">
              <CalendarioVariasFechas
                campos={[
                  { clave: "nidal", etiqueta: "Colocar nidal", valor: formData.fechaColocarNidal, onChange: (v) => set("fechaColocarNidal", v), clase: "bg-amber-100 text-amber-700 ring-1 ring-amber-300" },
                  { clave: "parto", etiqueta: "Parto estimado", valor: formData.fechaEstimadaParto, onChange: (v) => set("fechaEstimadaParto", v), clase: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300" },
                ]}
                referencias={fechaCruza ? [{ iso: fechaCruza, etiqueta: "Cruza", clase: "bg-pink-100 text-pink-700 ring-1 ring-pink-300" }] : []}
              />
              <div className="mt-3 border-t border-border pt-3">
                {sugerencia && !sugerenciaAplicada ? (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, fechaColocarNidal: sugerencia.nidal, fechaEstimadaParto: sugerencia.parto }))}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-200"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Sugerir según la cruza (nidal +{DIAS_NIDAL} días, parto +{DIAS_PARTO} días)
                  </button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {sugerencia
                      ? "Fechas sugeridas según la fecha de cruza. Puedes cambiarlas en el calendario."
                      : "Elige una cruza para sugerir las fechas. Si las dejas vacías, el trigger de Supabase puede calcularlas."}
                  </p>
                )}
              </div>
            </Seccion>
          </div>

          <Seccion titulo="Observaciones" icono={<NotebookPen />}>
            <textarea
              id="observaciones"
              value={formData.observaciones}
              onChange={(e) => set("observaciones", e.target.value)}
              rows={3}
              placeholder="Notas sobre esta gestación..."
              className={textareaSuave}
            />
          </Seccion>

          <PieFormulario guardando={loading} textoGuardar="Guardar Gestación" onCancel={onCancel} />
        </form>
      </CardContent>
    </Card>
  );
}
