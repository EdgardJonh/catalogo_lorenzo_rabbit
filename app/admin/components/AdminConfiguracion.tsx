"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Save, CalendarDays, Mail, Send, HandCoins } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/adminFetch";

interface AdminConfiguracionProps {
  supabase: SupabaseClient;
}

export default function AdminConfiguracion({ supabase }: AdminConfiguracionProps) {
  const [fecha, setFecha] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [politica, setPolitica] = useState("");
  const [politicaGuardada, setPoliticaGuardada] = useState("");
  const [guardandoPolitica, setGuardandoPolitica] = useState(false);

  useEffect(() => {
    supabase.from("configuracion").select("valor").eq("clave", "politica_abono").maybeSingle()
      .then(({ data }) => { setPolitica(data?.valor || ""); setPoliticaGuardada(data?.valor || ""); });
  }, [supabase]);

  const guardarPolitica = async () => {
    setGuardandoPolitica(true);
    try {
      const res = await adminFetch("/api/configuracion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clave: "politica_abono", valor: politica }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error);
      setPoliticaGuardada(politica.trim());
      toast.success(politica.trim() ? "Política del abono publicada en el catálogo" : "Política del abono quitada del catálogo");
    } catch (e: any) {
      toast.error("Error: " + e.message);
    } finally {
      setGuardandoPolitica(false);
    }
  };

  const enviarPrueba = async () => {
    setEnviando(true);
    try {
      const res = await adminFetch("/api/recordatorios?prueba=1");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error);
      toast.success(json.alertas ? `Correo enviado con ${json.alertas} recordatorios` : "Correo de prueba enviado (hoy no hay recordatorios)");
    } catch (e: any) {
      toast.error("No se pudo enviar: " + e.message);
    } finally {
      setEnviando(false);
    }
  };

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
    <div className="space-y-6">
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

    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HandCoins className="h-5 w-5 text-primary" />
          Política del abono
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Qué pasa con el abono si el cliente no retira su conejito o se arrepiente. Se muestra en «Cómo reservar» y antes de apartar. Si lo dejas vacío, no se muestra.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <textarea
          rows={3}
          maxLength={500}
          value={politica}
          onChange={(e) => setPolitica(e.target.value)}
          placeholder="Ej: Si no retiras tu conejito en la fecha acordada y no reagendas, el abono queda como crédito por 30 días."
          className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <Button type="button" disabled={guardandoPolitica || politica.trim() === politicaGuardada} onClick={guardarPolitica}>
          {guardandoPolitica ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
          Guardar
        </Button>
      </CardContent>
    </Card>

    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-primary" />
          Recordatorios por correo
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Cada mañana llega un correo con los partos, nidales y entregas de hoy y mañana (y las entregas atrasadas). Si no hay nada pendiente, no se envía.
        </p>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="outline" disabled={enviando} onClick={enviarPrueba}>
          {enviando ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}
          Enviar correo de prueba
        </Button>
      </CardContent>
    </Card>
    </div>
  );
}
