"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect } from "react";
import { Cruza, Conejo } from "../../../lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CalendarDays, Heart, NotebookPen, Sparkles } from "lucide-react";
import ConejoPicker from "./ConejoPicker";
import { CalendarioVariasFechas } from "./CalendarioFecha";
import {
  EncabezadoFormulario, Seccion, Pastillas, PieFormulario, textareaSuave,
  convertDMYToYMD, sumarDias, aDMY,
} from "./formDesign";

interface AdminCruzaFormProps {
  cruza: Cruza | null;
  conejos: Conejo[];
  onSave: () => void;
  onCancel: () => void;
}

type Estado = "programada" | "en_proceso" | "completada" | "cancelada";

const ESTADOS: { value: Estado; label: string; activa: string }[] = [
  { value: "programada", label: "Programada", activa: "border-slate-500 bg-slate-500 text-white shadow-md" },
  { value: "en_proceso", label: "En proceso", activa: "border-blue-500 bg-blue-500 text-white shadow-md" },
  { value: "completada", label: "Completada", activa: "border-emerald-500 bg-emerald-500 text-white shadow-md" },
  { value: "cancelada",  label: "Cancelada",  activa: "border-red-500 bg-red-500 text-white shadow-md" },
];

/** Gestación promedio de una coneja, para sugerir el parto esperado */
const DIAS_GESTACION = 31;

export default function AdminCruzaForm({ cruza, conejos, onSave, onCancel }: AdminCruzaFormProps) {
  const machos = conejos.filter((c) => c.sexo === "Macho" && (c.categoria === "reproductor" || c.categoria === "padre"));
  const hembras = conejos.filter((c) => c.sexo === "Hembra" && (c.categoria === "reproductor" || c.categoria === "madre"));

  const [formData, setFormData] = useState({
    id: "", idPadre: "", idMadre: "", fechaCruza: "",
    fechaPartoEsperado: "", fechaPartoReal: "",
    estado: "programada" as Estado,
    notas: "",
  });
  const [loading, setLoading] = useState(false);
  const [loadingId, setLoadingId] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cruza) {
      setFormData({
        id: cruza.id, idPadre: cruza.idPadre, idMadre: cruza.idMadre,
        fechaCruza: convertDMYToYMD(cruza.fechaCruza),
        fechaPartoEsperado: cruza.fechaPartoEsperado ? convertDMYToYMD(cruza.fechaPartoEsperado) : "",
        fechaPartoReal: cruza.fechaPartoReal ? convertDMYToYMD(cruza.fechaPartoReal) : "",
        estado: cruza.estado, notas: cruza.notas || "",
      });
    } else {
      setLoadingId(true);
      adminFetch("/api/cruzas?nextId=true")
        .then((r) => r.json())
        .then((json) => setFormData((prev) => ({ ...prev, id: json.nextId ?? "001" })))
        .catch(() => setFormData((prev) => ({ ...prev, id: "001" })))
        .finally(() => setLoadingId(false));
    }
  }, [cruza]);

  const set = (field: string, value: string | null) => setFormData((prev) => ({ ...prev, [field]: value ?? "" }));

  const partoSugerido = formData.fechaCruza ? sumarDias(formData.fechaCruza, DIAS_GESTACION) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.idPadre || !formData.idMadre) { setError("Debes seleccionar la madre y el padre"); return; }
    if (formData.idPadre === formData.idMadre) { setError("El padre y la madre deben ser diferentes"); return; }
    if (!formData.fechaCruza) { setError("La fecha de cruza es requerida"); return; }

    setLoading(true);
    try {
      const res = await adminFetch("/api/cruzas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: formData.id, idPadre: formData.idPadre, idMadre: formData.idMadre,
          fechaCruza: formData.fechaCruza,
          fechaPartoEsperado: formData.fechaPartoEsperado || null,
          fechaPartoReal: formData.fechaPartoReal || null,
          estado: formData.estado, notas: formData.notas || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error al guardar la cruza");
      onSave();
    } catch (err: any) {
      setError(err.message || "Error al guardar la cruza");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <EncabezadoFormulario
        titulo={cruza ? "Editar Cruza" : "Nueva Cruza"}
        id={formData.id}
        cargandoId={loadingId}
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

          {/* Madre y padre: listas de tarjetas con foto */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Seccion titulo="Madre" icono={<span className="text-rose-500">♀</span>} requerido>
              <ConejoPicker rol="madre" conejos={hembras} value={formData.idMadre} onChange={(id) => set("idMadre", id)} />
            </Seccion>
            <Seccion titulo="Padre" icono={<span className="text-sky-500">♂</span>} requerido>
              <ConejoPicker rol="padre" conejos={machos} value={formData.idPadre} onChange={(id) => set("idPadre", id)} />
            </Seccion>
          </div>

          {/* Fechas (calendario con pestañas) + estado */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Seccion
              titulo="Fechas"
              icono={<CalendarDays />}
              panel
              className="lg:col-span-3"
              extra={partoSugerido && partoSugerido !== formData.fechaPartoEsperado ? (
                <button type="button" onClick={() => set("fechaPartoEsperado", partoSugerido)}
                  className="flex items-center gap-1 rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-200"
                  title={`Fecha de cruza + ${DIAS_GESTACION} días`}>
                  <Sparkles className="h-3.5 w-3.5" /> Parto esperado: {aDMY(partoSugerido)}
                </button>
              ) : undefined}
            >
              <CalendarioVariasFechas
                campos={[
                  { clave: "cruza", etiqueta: "Cruza", valor: formData.fechaCruza, onChange: (v) => set("fechaCruza", v), requerido: true, clase: "bg-pink-100 text-pink-700 ring-1 ring-pink-300" },
                  { clave: "esperado", etiqueta: "Parto esperado", valor: formData.fechaPartoEsperado, onChange: (v) => set("fechaPartoEsperado", v), clase: "bg-amber-100 text-amber-700 ring-1 ring-amber-300" },
                  { clave: "real", etiqueta: "Parto real", valor: formData.fechaPartoReal, onChange: (v) => set("fechaPartoReal", v), clase: "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300" },
                ]}
              />
            </Seccion>

            <div className="space-y-6 lg:col-span-2">
              <Seccion titulo="Estado" icono={<Heart />}>
                <Pastillas opciones={ESTADOS} valor={formData.estado} onChange={(v) => set("estado", v)} />
              </Seccion>

              <Seccion titulo="Notas" icono={<NotebookPen />}>
                <textarea
                  id="notas"
                  value={formData.notas}
                  onChange={(e) => set("notas", e.target.value)}
                  rows={6}
                  placeholder="Observaciones adicionales..."
                  className={textareaSuave}
                />
              </Seccion>
            </div>
          </div>

          <PieFormulario guardando={loading} textoGuardar="Guardar Cruza" onCancel={onCancel} />
        </form>
      </CardContent>
    </Card>
  );
}
