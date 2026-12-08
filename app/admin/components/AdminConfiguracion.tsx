"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Save, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/adminFetch";

interface AdminConfiguracionProps {
  supabase: SupabaseClient;
}

export default function AdminConfiguracion({ supabase }: AdminConfiguracionProps) {
  const [fecha, setFecha] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const cargar = async () => {
      try {
        const { data, error } = await supabase
          .from("configuracion")
          .select("valor")
          .eq("clave", "fecha_proxima_camada")
          .maybeSingle();
        if (error) throw error;
        setFecha(data?.valor || "");
      } catch (e: any) {
        toast.error("Error al cargar configuración: " + e.message);
      } finally {
        setLoading(false);
      }
    };
    cargar();
  }, [supabase]);

  const guardar = async (valor: string) => {
    setSaving(true);
    try {
      const res = await adminFetch("/api/configuracion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clave: "fecha_proxima_camada", valor }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error);
      setFecha(valor);
      toast.success(valor ? "Fecha de próxima camada guardada" : "Fecha eliminada");
    } catch (e: any) {
      toast.error("Error: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" />
          Próxima camada
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Esta fecha se muestra en el banner &quot;¡Conejitos disponibles!&quot; del catálogo.
        </p>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); guardar(fecha); }}
          >
            <div className="space-y-2">
              <Label htmlFor="fechaProximaCamada">Fecha de entrega</Label>
              <Input
                id="fechaProximaCamada"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Si la dejas vacía, el banner mostrará &quot;¡muy pronto!&quot;.
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
                Guardar
              </Button>
              <Button type="button" variant="outline" disabled={saving || !fecha} onClick={() => guardar("")}>
                Quitar fecha
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
