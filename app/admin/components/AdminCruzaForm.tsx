"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect } from "react";
import { Cruza, Conejo } from "../../../lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { X, Save, Loader2, AlertCircle } from "lucide-react";
import { listaDesplegableAdmin } from "./selectStyles";

interface AdminCruzaFormProps {
  cruza: Cruza | null;
  conejos: Conejo[];
  onSave: () => void;
  onCancel: () => void;
}

const convertDMYToYMD = (dmy: string): string => {
  if (!dmy) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dmy)) return dmy;
  const p = dmy.split("-");
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : dmy;
};

export default function AdminCruzaForm({ cruza, conejos, onSave, onCancel }: AdminCruzaFormProps) {
  const machos = conejos.filter((c) => c.sexo === "Macho" && (c.categoria === "reproductor" || c.categoria === "padre"));
  const hembras = conejos.filter((c) => c.sexo === "Hembra" && (c.categoria === "reproductor" || c.categoria === "madre"));

  /** Texto que se muestra en el select cerrado para cada conejo */
  const etiquetaConejo = (c: Conejo) => `${c.nombre ? `${c.nombre} — ` : ""}${c.id} · ${c.raza}`;
  const itemsMachos = Object.fromEntries(machos.map((m) => [m.id, etiquetaConejo(m)]));
  const itemsHembras = Object.fromEntries(hembras.map((h) => [h.id, etiquetaConejo(h)]));
  const itemsEstado = { programada: "Programada", en_proceso: "En Proceso", completada: "Completada", cancelada: "Cancelada" };

  // Estilos comunes para que inputs, selects y textarea se vean iguales
  const campo = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground";
  const listaDesplegable = listaDesplegableAdmin;

  const OpcionConejo = ({ c }: { c: Conejo }) => (
    <span className="flex flex-col py-0.5 leading-tight">
      <span className="font-medium text-foreground">{c.nombre || <span className="italic font-normal text-muted-foreground">Sin nombre</span>}</span>
      <span className="text-xs text-muted-foreground">{c.id} · {c.raza} ({c.categoria})</span>
    </span>
  );

  const [formData, setFormData] = useState({
    id: "", idPadre: "", idMadre: "", fechaCruza: "",
    fechaPartoEsperado: "", fechaPartoReal: "",
    estado: "programada" as "programada" | "en_proceso" | "completada" | "cancelada",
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
        .then((json) => {
          setFormData((prev) => ({ ...prev, id: json.nextId ?? "001" }));
        })
        .catch(() => {
          setFormData((prev) => ({ ...prev, id: "001" }));
        })
        .finally(() => setLoadingId(false));
    }
  }, [cruza]);

  const set = (field: string, value: string | null) => setFormData((prev) => ({ ...prev, [field]: value ?? "" }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!formData.idPadre || !formData.idMadre) { setError("Debes seleccionar padre y madre"); return; }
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
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{cruza ? "Editar Cruza" : "Nueva Cruza"}</CardTitle>
        <Button variant="ghost" size="icon" onClick={onCancel}><X className="h-4 w-4" /></Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="id">ID</Label>
            <div className="relative">
              <Input id="id" value={loadingId ? "Generando..." : formData.id} readOnly required className={`${campo} bg-muted font-mono cursor-default`} />
              {loadingId && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Padre (Macho) <span className="text-destructive">*</span></Label>
              <Select value={formData.idPadre || null} onValueChange={(v) => set("idPadre", v as string | null)} items={itemsMachos}>
                <SelectTrigger className={`${campo} pr-2`}><SelectValue placeholder="Selecciona un macho" className="truncate" /></SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start" className={listaDesplegable}>
                  {machos.map((m) => (
                    <SelectItem key={m.id} value={m.id} className="py-1.5">
                      <OpcionConejo c={m} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {machos.length === 0 && <p className="text-xs text-amber-500">No hay machos disponibles (categoría: reproductor o padre)</p>}
            </div>
            <div className="space-y-2">
              <Label>Madre (Hembra) <span className="text-destructive">*</span></Label>
              <Select value={formData.idMadre || null} onValueChange={(v) => set("idMadre", v as string | null)} items={itemsHembras}>
                <SelectTrigger className={`${campo} pr-2`}><SelectValue placeholder="Selecciona una hembra" className="truncate" /></SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="start" className={listaDesplegable}>
                  {hembras.map((h) => (
                    <SelectItem key={h.id} value={h.id} className="py-1.5">
                      <OpcionConejo c={h} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hembras.length === 0 && <p className="text-xs text-amber-500">No hay hembras disponibles (categoría: reproductor o madre)</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fechaCruza">Fecha de Cruza <span className="text-destructive">*</span></Label>
              <Input id="fechaCruza" type="date" value={formData.fechaCruza} onChange={(e) => set("fechaCruza", e.target.value)} required className={campo} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaPartoEsperado">Parto Esperado</Label>
              <Input id="fechaPartoEsperado" type="date" value={formData.fechaPartoEsperado} onChange={(e) => set("fechaPartoEsperado", e.target.value)} className={campo} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaPartoReal">Parto Real</Label>
              <Input id="fechaPartoReal" type="date" value={formData.fechaPartoReal} onChange={(e) => set("fechaPartoReal", e.target.value)} className={campo} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Estado</Label>
            <Select value={formData.estado} onValueChange={(v) => set("estado", v as string | null)} items={itemsEstado}>
              <SelectTrigger className={`${campo} pr-2`}><SelectValue /></SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="start" className={listaDesplegable}>
                <SelectItem value="programada">Programada</SelectItem>
                <SelectItem value="en_proceso">En Proceso</SelectItem>
                <SelectItem value="completada">Completada</SelectItem>
                <SelectItem value="cancelada">Cancelada</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notas">Notas</Label>
            <textarea
              id="notas"
              value={formData.notas}
              onChange={(e) => set("notas", e.target.value)}
              rows={3}
              placeholder="Observaciones adicionales..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-none"
            />
          </div>

          <Separator />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Guardando...</> : <><Save className="h-4 w-4 mr-2" />Guardar Cruza</>}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
