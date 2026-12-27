"use client";
import { adminFetch } from "@/lib/adminFetch";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Conejo, Cruza } from "../../../lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Camera, FolderOpen, Trash2, Rabbit, Tag, CalendarDays, Users, Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";
import CruzaPicker from "./CruzaPicker";
import CalendarioFecha from "./CalendarioFecha";
import { EncabezadoFormulario, Seccion, Etiqueta, Pastillas, PieFormulario, campoSuave, aDMY } from "./formDesign";

const RAZAS = ["Mini Lop", "Fuzzy Lop", "Holland Lop"];

interface AdminConejoFormProps {
  conejo: Conejo | null;
  cruzas: Cruza[];
  conejos: Conejo[];
  onSave: () => void;
  onCancel: () => void;
}

const convertDMYToYMD = (dmy: string): string => {
  if (!dmy) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dmy)) return dmy;
  const partes = dmy.split("-");
  if (partes.length === 3) {
    const [dd, mm, yyyy] = partes;
    return `${yyyy}-${mm}-${dd}`;
  }
  return dmy;
};

const CATEGORIAS = [
  { value: "ventas",      label: "Ventas",      emoji: "🛒", active: "bg-blue-500 text-white border-blue-600 shadow-lg shadow-blue-500/25" },
  { value: "reproductor", label: "Reproductor", emoji: "🐇", active: "bg-violet-500 text-white border-violet-600 shadow-lg shadow-violet-500/25" },
  { value: "padre",       label: "Padre",       emoji: "♂️", active: "bg-emerald-500 text-white border-emerald-600 shadow-lg shadow-emerald-500/25" },
  { value: "madre",       label: "Madre",       emoji: "♀️", active: "bg-rose-500 text-white border-rose-600 shadow-lg shadow-rose-500/25" },
] as const;

export default function AdminConejoForm({ conejo, cruzas, conejos, onSave, onCancel }: AdminConejoFormProps) {
  const [formData, setFormData] = useState({
    id: "", nombre: "", raza: "", sexo: "Macho", precio: "",
    tieneDescuento: false, porcentajeDescuento: 0,
    fechaNacimiento: "", disponibilidad: "Disponible",
    fotoPrincipal: "", fotosAdicionales: "",
    reproductor: false,
    categoria: "ventas" as "reproductor" | "ventas" | "padre" | "madre",
    visible: true,
    idCruza: "",
  });
  const [loading, setLoading] = useState(false);
  const [loadingId, setLoadingId] = useState(false);
  const [previewPrincipal, setPreviewPrincipal] = useState<string | null>(null);
  const [previewAdicionales, setPreviewAdicionales] = useState<string[]>([]);
  const fileInputPrincipalRef = useRef<HTMLInputElement>(null);
  const fileInputPrincipalGalleryRef = useRef<HTMLInputElement>(null);
  const fileInputAdicionalesRef = useRef<HTMLInputElement>(null);
  const fileInputAdicionalesGalleryRef = useRef<HTMLInputElement>(null);
  const [principalFile, setPrincipalFile] = useState<File | null>(null);
  const [adicionalesFiles, setAdicionalesFiles] = useState<File[]>([]);

  useEffect(() => {
    setPrincipalFile(null);
    setAdicionalesFiles([]);
    if (conejo) {
      setFormData({
        id: conejo.id,
        nombre: (conejo as any).nombre || "",
        raza: conejo.raza, sexo: conejo.sexo,
        precio: conejo.precio.toString(), tieneDescuento: conejo.tieneDescuento,
        porcentajeDescuento: (conejo as any).porcentajeDescuento || (conejo.tieneDescuento ? 30 : 0),
        fechaNacimiento: convertDMYToYMD(conejo.fechaNacimiento),
        disponibilidad: conejo.disponibilidad, fotoPrincipal: conejo.fotoPrincipal,
        fotosAdicionales: conejo.fotosAdicionales.join("\n"),
        reproductor: conejo.reproductor,
        categoria: conejo.categoria || (conejo.reproductor ? "reproductor" : "ventas"),
        visible: conejo.visible ?? true,
        idCruza: conejo.idCruza || "",
      });
      setPreviewPrincipal(conejo.fotoPrincipal || null);
      setPreviewAdicionales(conejo.fotosAdicionales || []);
    } else {
      setFormData({ id: "", nombre: "", raza: "", sexo: "Macho", precio: "", tieneDescuento: false, porcentajeDescuento: 0, fechaNacimiento: "", disponibilidad: "Disponible", fotoPrincipal: "", fotosAdicionales: "", reproductor: false, categoria: "ventas", visible: true, idCruza: "" });
      setPreviewPrincipal(null);
      setPreviewAdicionales([]);
      setLoadingId(true);
      adminFetch("/api/conejos?nextId=true")
        .then((r) => r.json())
        .then((json) => setFormData((prev) => ({ ...prev, id: json.nextId ?? "C1" })))
        .catch(() => setFormData((prev) => ({ ...prev, id: "C1" })))
        .finally(() => setLoadingId(false));
    }
  }, [conejo]);

  useEffect(() => {
    if (formData.fotoPrincipal) setPreviewPrincipal(formData.fotoPrincipal);
  }, [formData.fotoPrincipal]);

  useEffect(() => {
    const fotos = formData.fotosAdicionales.split("\n").map((f) => f.trim()).filter(Boolean);
    setPreviewAdicionales(fotos);
  }, [formData.fotosAdicionales]);

  const set = (field: string, value: any) => setFormData((prev) => ({ ...prev, [field]: value }));

  const handleCategoriaChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      categoria: value as any,
      ...(value === "padre" ? { sexo: "Macho" } : {}),
      ...(value === "madre" ? { sexo: "Hembra" } : {}),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.id || !formData.raza) { toast.error("ID y Raza son obligatorios."); return; }
    if (!formData.fotoPrincipal.trim() && !principalFile) { toast.error("La foto principal es obligatoria."); return; }

    setLoading(true);
    const toastId = toast.loading(principalFile || adicionalesFiles.length > 0 ? "Subiendo imágenes..." : "Guardando conejito...");

    try {
      let finalFotoPrincipal = formData.fotoPrincipal.trim();
      const finalFotosAdicionales: string[] = formData.fotosAdicionales.split("\n").map((f) => f.trim()).filter(Boolean);

      if (principalFile) {
        const safeId = (formData.id || "nuevo").replace(/[^A-Za-z0-9_-]/g, "");
        const ext = principalFile.name.split(".").pop() || "jpg";
        const body = new FormData();
        body.append("file", principalFile);
        body.append("path", `principal/${safeId}-${Date.now()}.${ext}`);
        const res = await adminFetch("/api/upload", { method: "POST", body });
        const text = await res.text();
        if (!res.ok) throw new Error(JSON.parse(text)?.error || "Error al subir la foto principal");
        const json = JSON.parse(text);
        if (!json.url) throw new Error("No se recibió URL de la foto principal");
        finalFotoPrincipal = json.url;
      }

      if (adicionalesFiles.length > 0) {
        toast.loading("Subiendo fotos adicionales...", { id: toastId });
        const safeId = (formData.id || "nuevo").replace(/[^A-Za-z0-9_-]/g, "");
        for (let i = 0; i < adicionalesFiles.length; i++) {
          const file = adicionalesFiles[i];
          const ext = file.name.split(".").pop() || "jpg";
          const body = new FormData();
          body.append("file", file);
          body.append("path", `adicionales/${safeId}-${Date.now()}-${i}.${ext}`);
          const res = await adminFetch("/api/upload", { method: "POST", body });
          const text = await res.text();
          if (!res.ok) throw new Error(JSON.parse(text)?.error || `Error al subir foto adicional`);
          const json = JSON.parse(text);
          if (!json.url) throw new Error(`No se recibió URL para ${file.name}`);
          finalFotosAdicionales.push(json.url);
        }
      }

      toast.loading("Guardando en base de datos...", { id: toastId });
      const porcentajeDescuento = parseFloat(formData.porcentajeDescuento.toString()) || 0;

      const res = await adminFetch("/api/conejos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: formData.id,
          nombre: formData.nombre || null,
          raza: formData.raza, sexo: formData.sexo,
          precio: parseFloat(formData.precio) || 0,
          tiene_descuento: porcentajeDescuento > 0,
          porcentaje_descuento: porcentajeDescuento,
          fechaNacimiento: formData.fechaNacimiento,
          disponibilidad: formData.disponibilidad,
          // Con esto el servidor sabe si la disponibilidad se cambió aquí o no
          disponibilidadOriginal: conejo?.disponibilidad,
          fotoPrincipal: finalFotoPrincipal,
          fotosAdicionales: finalFotosAdicionales,
          reproductor: formData.categoria !== "ventas",
          categoria: formData.categoria,
          visible: formData.visible,
          idCruza: formData.idCruza || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Error al guardar");

      setPrincipalFile(null);
      setAdicionalesFiles([]);
      toast.success(conejo ? `Conejito ${formData.id} actualizado` : `Conejito ${formData.id} creado`, { id: toastId });
      onSave();
    } catch (err: any) {
      toast.error(err.message || "Error al guardar el conejito", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewPrincipal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setPreviewPrincipal(reader.result as string);
    reader.readAsDataURL(file);
    setPrincipalFile(file);
  };

  const handlePreviewAdicionales = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newPreviews: string[] = [];
    const newFiles: File[] = [];
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        newPreviews.push(reader.result as string);
        if (newPreviews.length === files.length) setPreviewAdicionales((prev) => [...prev, ...newPreviews]);
      };
      reader.readAsDataURL(file);
      newFiles.push(file);
    });
    setAdicionalesFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveAdicional = (index: number) => {
    const fotos = formData.fotosAdicionales.split("\n").map((f) => f.trim()).filter(Boolean);
    fotos.splice(index, 1);
    setFormData((prev) => ({ ...prev, fotosAdicionales: fotos.join("\n") }));
    setAdicionalesFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Camada: mapa de conejos para mostrar los nombres en el buscador de cruzas
  const conejosMap = useMemo(() => new Map(conejos.map((c) => [c.id, c])), [conejos]);
  // En "Camada" se muestran primero las cruzas completadas (las que ya tuvieron crías)
  const esCamadaProbable = useCallback((c: Cruza) => c.estado === "completada", []);

  const isVentas = formData.categoria === "ventas";
  const isPadre = formData.categoria === "padre";
  const isMadre = formData.categoria === "madre";
  const hasNombre = isPadre || isMadre;
  const isEditing = !!conejo;
  // Campos de venta: siempre para ventas; al editar cualquier categoría también se muestran
  const showVentaFields = isVentas || isEditing;

  // Razas: las conocidas + la del conejo si es otra (al editar)
  const razas = RAZAS.includes(formData.raza) || !formData.raza ? RAZAS : [...RAZAS, formData.raza];

  const precioNum = parseFloat(formData.precio) || 0;
  const descuento = parseFloat(formData.porcentajeDescuento.toString()) || 0;
  const precioFinal = Math.round(precioNum * (1 - descuento / 100));
  const formatoCLP = (v: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

  /** Edad legible a partir de "YYYY-MM-DD" */
  const edad = (() => {
    if (!formData.fechaNacimiento) return null;
    const [y, m, d] = formData.fechaNacimiento.split("-").map(Number);
    const nac = new Date(y, m - 1, d);
    const hoy = new Date();
    const dias = Math.floor((hoy.getTime() - nac.getTime()) / 86400000);
    if (dias < 0) return "Fecha futura";
    if (dias < 60) return `${dias} día${dias === 1 ? "" : "s"}`;
    const meses = Math.floor(dias / 30.44);
    if (meses < 24) return `${meses} meses`;
    return `${Math.floor(meses / 12)} años`;
  })();

  const onSubmitConValidacion = (e: React.FormEvent) => {
    if (!formData.fechaNacimiento) { e.preventDefault(); toast.error("Elige la fecha de nacimiento en el calendario."); return; }
    if (!formData.raza) { e.preventDefault(); toast.error("Elige una raza."); return; }
    if (isVentas && !formData.precio) { e.preventDefault(); toast.error("El precio es obligatorio para conejos de venta."); return; }
    return handleSubmit(e);
  };

  const categoriaActual = CATEGORIAS.find((c) => c.value === formData.categoria) ?? CATEGORIAS[0];
  const botonFoto = "flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 shadow-sm hover:bg-violet-100";
  let paso = 0;

  return (
    <Card className="overflow-visible">
      <EncabezadoFormulario
        titulo={conejo ? "Editar Conejito" : "Nuevo Conejito"}
        id={formData.id}
        cargandoId={loadingId}
        onCancel={onCancel}
      />
      <CardContent>
        <form onSubmit={onSubmitConValidacion}>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">

            {/* ── Columna principal: pasos en orden ── */}
            <div className="space-y-5 lg:col-span-2">

              <Seccion paso={++paso} titulo="Categoría" requerido panel>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {CATEGORIAS.map(({ value, label, emoji, active }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleCategoriaChange(value)}
                      aria-pressed={formData.categoria === value}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 text-sm font-semibold transition-all duration-150",
                        formData.categoria === value
                          ? active
                          : "border-border bg-background text-muted-foreground hover:border-violet-300 hover:text-foreground"
                      )}
                    >
                      <span className="text-2xl">{emoji}</span>
                      {label}
                    </button>
                  ))}
                </div>
              </Seccion>

              <Seccion paso={++paso} titulo="Datos" panel>
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  {hasNombre && (
                    <div className="sm:col-span-2">
                      <Etiqueta htmlFor="nombre" requerido>Nombre</Etiqueta>
                      <input
                        id="nombre"
                        value={formData.nombre}
                        onChange={(e) => set("nombre", e.target.value)}
                        placeholder={isPadre ? "Nombre del padre" : "Nombre de la madre"}
                        required
                        className={campoSuave}
                      />
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <Etiqueta requerido>Raza</Etiqueta>
                    <Pastillas
                      opciones={razas.map((r) => ({ value: r, label: r }))}
                      valor={formData.raza}
                      onChange={(v) => set("raza", v)}
                    />
                  </div>
                  <div>
                    <Etiqueta>Sexo{(isPadre || isMadre) && <span className="ml-1 font-normal normal-case">(según la categoría)</span>}</Etiqueta>
                    <Pastillas
                      opciones={[
                        { value: "Macho", label: "♂ Macho", activa: "border-sky-500 bg-sky-500 text-white shadow-md" },
                        { value: "Hembra", label: "♀ Hembra", activa: "border-rose-500 bg-rose-500 text-white shadow-md" },
                      ]}
                      valor={formData.sexo}
                      onChange={(v) => set("sexo", v)}
                      disabled={isPadre || isMadre}
                    />
                  </div>
                </div>
              </Seccion>

              <Seccion paso={++paso} titulo="Nacimiento" requerido panel>
                <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[minmax(0,20rem)_1fr]">
                  <div className="rounded-2xl bg-background p-3 shadow-sm">
                    <CalendarioFecha
                      value={formData.fechaNacimiento}
                      onChange={(iso) => set("fechaNacimiento", iso)}
                      saltoAnual
                      etiquetaElegida="Nacimiento"
                    />
                  </div>
                  <div className="flex flex-col gap-3">
                    <div className="rounded-2xl bg-background p-4 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fecha</p>
                      <p className="mt-1 text-xl font-bold text-foreground">{formData.fechaNacimiento ? aDMY(formData.fechaNacimiento) : "—"}</p>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 p-4 text-white shadow-md">
                      <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Edad</p>
                      <p className="mt-1 text-xl font-bold">{edad ?? "—"}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">Toca un día en el calendario. Usa « » para cambiar de año.</p>
                  </div>
                </div>
              </Seccion>

              {/* Venta: ventas nuevos O cualquier categoría al editar */}
              {showVentaFields && (
                <Seccion paso={++paso} titulo="Venta" panel>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <Etiqueta htmlFor="precio" requerido={isVentas}>Precio (CLP)</Etiqueta>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                        <input
                          id="precio" type="number" min="0" inputMode="numeric"
                          value={formData.precio}
                          onChange={(e) => set("precio", e.target.value)}
                          placeholder="0"
                          className={cn(campoSuave, "pl-8")}
                        />
                      </div>
                    </div>
                    <div>
                      <Etiqueta htmlFor="porcentajeDescuento">Descuento</Etiqueta>
                      <div className="relative">
                        <input
                          id="porcentajeDescuento" type="number" min="0" max="100" step="0.1" inputMode="decimal"
                          value={formData.porcentajeDescuento}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value) || 0;
                            setFormData((prev) => ({ ...prev, porcentajeDescuento: v, tieneDescuento: v > 0 }));
                          }}
                          placeholder="0"
                          className={cn(campoSuave, "pr-9")}
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                      </div>
                    </div>
                    <div>
                      <Etiqueta>Precio final</Etiqueta>
                      <div className="flex h-11 items-center gap-2 rounded-xl bg-violet-100 px-4">
                        <span className="text-base font-bold text-violet-700">{precioNum > 0 ? formatoCLP(precioFinal) : "—"}</span>
                        {descuento > 0 && precioNum > 0 && <span className="text-xs text-violet-500 line-through">{formatoCLP(precioNum)}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <Etiqueta>Disponibilidad</Etiqueta>
                      <Pastillas
                        opciones={[
                          { value: "Disponible", label: "Disponible", activa: "border-emerald-500 bg-emerald-500 text-white shadow-md" },
                          { value: "Reservado", label: "Reservado", activa: "border-amber-500 bg-amber-500 text-white shadow-md" },
                          { value: "no Disponible", label: "No disponible", activa: "border-red-500 bg-red-500 text-white shadow-md" },
                        ]}
                        valor={formData.disponibilidad}
                        onChange={(v) => set("disponibilidad", v)}
                      />
                    </div>
                    <div>
                      <Etiqueta>Catálogo</Etiqueta>
                      <label htmlFor="visible" className="flex h-[38px] w-fit cursor-pointer items-center gap-2.5 rounded-full border border-border bg-background px-4 text-sm font-medium">
                        <Switch id="visible" checked={formData.visible} onCheckedChange={(v) => set("visible", v)} />
                        {formData.visible ? "Visible" : "Oculto"}
                      </label>
                    </div>
                  </div>
                </Seccion>
              )}

              <Seccion
                paso={++paso}
                titulo="Camada"
                panel
                descripcion="Opcional. En el catálogo se mostrarán la madre y el padre de esta cruza."
                extra={formData.idCruza ? (
                  <button type="button" onClick={() => set("idCruza", "")}
                    className="rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-destructive">
                    Quitar camada
                  </button>
                ) : undefined}
              >
                <CruzaPicker
                  cruzas={cruzas}
                  conejosMap={conejosMap}
                  value={formData.idCruza}
                  onChange={(id) => set("idCruza", id)}
                  esPendiente={esCamadaProbable}
                  etiquetaPendientes="Completadas"
                />
              </Seccion>

              <Seccion paso={++paso} titulo="Fotos adicionales" panel descripcion="Opcional. Se muestran en la galería del conejito.">
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {previewAdicionales.map((foto, i) => (
                    <div key={i} className="group relative">
                      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border">
                        <Image src={foto} alt={`Foto ${i + 1}`} fill className="object-cover" sizes="120px" unoptimized />
                      </div>
                      <button type="button" title="Quitar foto" onClick={() => handleRemoveAdicional(i)}
                        className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-white opacity-0 shadow transition-opacity group-hover:opacity-100 focus-visible:opacity-100">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <div className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/50 p-1.5">
                    <label className={cn(botonFoto, "w-full px-1 py-1 text-[11px]")}>
                      <Camera className="h-3 w-3" />Cámara
                      <input ref={fileInputAdicionalesRef} type="file" accept="image/*" capture="environment" multiple onChange={handlePreviewAdicionales} className="hidden" />
                    </label>
                    <label className={cn(botonFoto, "w-full px-1 py-1 text-[11px]")}>
                      <FolderOpen className="h-3 w-3" />Galería
                      <input ref={fileInputAdicionalesGalleryRef} type="file" accept="image/*" multiple onChange={handlePreviewAdicionales} className="hidden" />
                    </label>
                  </div>
                </div>
              </Seccion>
            </div>

            {/* ── Columna lateral: foto principal + resumen (fija al hacer scroll) ── */}
            <aside className="lg:sticky lg:top-4">
              <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
                {/* Foto principal */}
                <div className="relative aspect-square w-full bg-violet-50">
                  {previewPrincipal ? (
                    <>
                      <Image src={previewPrincipal} alt="Foto principal" fill className="object-cover" sizes="(min-width: 1024px) 30vw, 100vw" unoptimized />
                      <button type="button" title="Quitar foto"
                        onClick={() => { set("fotoPrincipal", ""); setPreviewPrincipal(null); setPrincipalFile(null); }}
                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <div className="absolute inset-3 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-violet-300 text-violet-500">
                      <ImageIcon className="h-10 w-10" />
                      <p className="text-sm font-semibold">Foto principal <span className="text-destructive">*</span></p>
                      <div className="flex gap-2">
                        <label className={botonFoto}>
                          <Camera className="h-3.5 w-3.5" />Cámara
                          <input ref={fileInputPrincipalRef} type="file" accept="image/*" capture="environment" onChange={handlePreviewPrincipal} className="hidden" />
                        </label>
                        <label className={botonFoto}>
                          <FolderOpen className="h-3.5 w-3.5" />Galería
                          <input ref={fileInputPrincipalGalleryRef} type="file" accept="image/*" onChange={handlePreviewPrincipal} className="hidden" />
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Resumen en vivo */}
                <div className="space-y-3 p-4">
                  <div>
                    <p className="text-lg font-bold leading-tight text-foreground">
                      {(hasNombre && formData.nombre) || formData.raza || "Nuevo conejito"}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{formData.id || "—"}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold", categoriaActual.active)}>
                      {categoriaActual.emoji} {categoriaActual.label}
                    </span>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", formData.sexo === "Hembra" ? "bg-rose-100 text-rose-700" : "bg-sky-100 text-sky-700")}>
                      {formData.sexo === "Hembra" ? "♀ Hembra" : "♂ Macho"}
                    </span>
                    {formData.raza && <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">{formData.raza}</span>}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-xl bg-muted/50 px-3 py-2">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Edad</dt>
                      <dd className="font-semibold text-foreground">{edad ?? "—"}</dd>
                    </div>
                    {showVentaFields ? (
                      <div className="rounded-xl bg-violet-50 px-3 py-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-violet-500">Precio</dt>
                        <dd className="font-semibold text-violet-700">{precioNum > 0 ? formatoCLP(precioFinal) : "—"}</dd>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-muted/50 px-3 py-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Camada</dt>
                        <dd className="truncate font-semibold text-foreground">{formData.idCruza || "—"}</dd>
                      </div>
                    )}
                  </dl>
                  {showVentaFields && (
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <span className={cn("rounded-full px-2.5 py-0.5 font-semibold", formData.disponibilidad === "Disponible" ? "bg-emerald-100 text-emerald-700" : formData.disponibilidad === "Reservado" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700")}>
                        {formData.disponibilidad === "Disponible" ? "Disponible" : formData.disponibilidad === "Reservado" ? "Reservado" : "No disponible"}
                      </span>
                      <span className={cn("rounded-full px-2.5 py-0.5 font-semibold", formData.visible ? "bg-violet-100 text-violet-700" : "bg-muted text-muted-foreground")}>
                        {formData.visible ? "Visible en catálogo" : "Oculto del catálogo"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>

          <div className="mt-6">
            <PieFormulario guardando={loading} textoGuardar="Guardar Conejito" onCancel={onCancel} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
