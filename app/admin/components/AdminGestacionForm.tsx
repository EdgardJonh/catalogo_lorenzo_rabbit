"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect, useMemo, useCallback } from "react";
import { Gestacion, Cruza, Conejo } from "../../../lib/supabase";
import CruzaPicker from "./CruzaPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { X, Save, Loader2, AlertCircle } from "lucide-react";

interface AdminGestacionFormProps {
  gestacion: Gestacion | null;
  cruzas: Cruza[];
  conejos: Conejo[];
  gestaciones: Gestacion[];
  onSave: () => void;
  onCancel: () => void;
}

const convertDMYToYMD = (dmy: string): string => {
  if (!dmy) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dmy)) return dmy;
  const p = dmy.split("-");
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : dmy;
};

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
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{gestacion ? "Editar Gestación" : "Nueva Gestación"}</CardTitle>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="id">ID</Label>
              <Input id="id" value={formData.id} onChange={(e) => set("id", e.target.value)} disabled={!!gestacion} required />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Cruza <span className="text-destructive">*</span></Label>
              <CruzaPicker
                cruzas={cruzas}
                conejosMap={conejosMap}
                value={formData.idCruza}
                onChange={(id) => set("idCruza", id)}
                esPendiente={esPendiente}
                etiquetaPendientes="Sin gestación"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fechaColocarNidal">Fecha para colocar nidal</Label>
              <Input id="fechaColocarNidal" type="date" value={formData.fechaColocarNidal} onChange={(e) => set("fechaColocarNidal", e.target.value)} />
              <p className="text-xs text-muted-foreground">Se calcula automáticamente si tienes el trigger de Supabase activo</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaEstimadaParto">Fecha estimada de parto</Label>
              <Input id="fechaEstimadaParto" type="date" value={formData.fechaEstimadaParto} onChange={(e) => set("fechaEstimadaParto", e.target.value)} />
              <p className="text-xs text-muted-foreground">Se calcula automáticamente si tienes el trigger de Supabase activo</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="observaciones">Observaciones</Label>
            <textarea
              id="observaciones"
              value={formData.observaciones}
              onChange={(e) => set("observaciones", e.target.value)}
              rows={3}
              placeholder="Notas sobre esta gestación..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          <Separator />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Guardando...</> : <><Save className="h-4 w-4 mr-2" />Guardar Gestación</>}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
