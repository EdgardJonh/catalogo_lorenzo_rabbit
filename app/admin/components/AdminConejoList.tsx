"use client";
import { useState, useMemo, useEffect, type ReactNode } from "react";
import { Conejo } from "../../../lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Pencil, Trash2, RefreshCw, Search, Eye, EyeOff,
  CheckCircle2, XCircle, ChevronLeft, ChevronRight, Loader2,
  ScanSearch, X, ImageOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import AdminReservas, { EstadoBadge } from "./AdminReservas";
import { estaDisponible } from "@/app/components/catalogo";

/** Miniatura de la foto principal, para reconocer al conejo en la fila */
function Miniatura({ conejo, size = "h-10 w-10", onClick }: { conejo: Conejo; size?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Ver conejito"
      className={cn("relative shrink-0 overflow-hidden rounded-md border border-border bg-muted hover:ring-2 hover:ring-primary transition", size)}
    >
      {conejo.fotoPrincipal ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={conejo.fotoPrincipal} alt={conejo.nombre || conejo.id} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <ImageOff className="absolute inset-0 m-auto h-4 w-4 text-muted-foreground" />
      )}
    </button>
  );
}

/** Ventana desplegable con la foto y los datos del conejo */
function ConejoPreviewModal({ conejo, onClose }: { conejo: Conejo; onClose: () => void }) {
  const fotos = [conejo.fotoPrincipal, ...(conejo.fotosAdicionales || [])].filter(Boolean);
  const [fotoActiva, setFotoActiva] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && fotos.length > 1) setFotoActiva((i) => (i + 1) % fotos.length);
      if (e.key === "ArrowLeft" && fotos.length > 1) setFotoActiva((i) => (i - 1 + fotos.length) % fotos.length);
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prevOverflow; };
  }, [onClose, fotos.length]);

  const formatoCLP = (v: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

  const datos: [string, ReactNode][] = [
    ["ID", <span key="id" className="font-mono">{conejo.id}</span>],
    ["Raza", conejo.raza],
    ["Sexo", conejo.sexo],
    ["Precio", formatoCLP(conejo.precio) + (conejo.tieneDescuento ? ` (-${conejo.porcentajeDescuento ?? 30}%)` : "")],
    ["Nacimiento", conejo.fechaNacimiento],
    ["Estado", conejo.disponibilidad],
    ["Visible", conejo.visible ? "Sí" : "No"],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Conejito ${conejo.nombre || conejo.id}`}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          title="Cerrar"
          className="absolute right-3 top-3 z-10 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative aspect-[4/3] w-full bg-muted">
          {fotos.length > 0 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotos[fotoActiva]} alt={conejo.nombre || conejo.id} className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <ImageOff className="h-8 w-8" /> Sin foto
            </div>
          )}
          {fotos.length > 1 && (
            <>
              <button type="button" onClick={() => setFotoActiva((i) => (i - 1 + fotos.length) % fotos.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70" title="Anterior">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => setFotoActiva((i) => (i + 1) % fotos.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70" title="Siguiente">
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {fotos.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-4 pt-3">
            {fotos.map((f, i) => (
              <button key={f + i} type="button" onClick={() => setFotoActiva(i)}
                className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-md border-2", i === fotoActiva ? "border-primary" : "border-transparent opacity-70 hover:opacity-100")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}

        <div className="p-4 space-y-3">
          <h3 className="text-lg font-bold text-foreground">{conejo.nombre || conejo.id}</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {datos.map(([k, v]) => (
              <div key={k} className="flex gap-1.5">
                <dt className="text-muted-foreground">{k}:</dt>
                <dd className="font-medium text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

interface AdminConejoListProps {
  conejos: Conejo[];
  loading: boolean;
  onEdit: (conejo: Conejo) => void;
  onDelete: (id: string) => void;
  onRefresh: () => void;
  onToggleVisible: (id: string, visible: boolean) => void;
  onToggleDisponibilidad: (id: string, disponibilidad: string) => Promise<void>;
}

export default function AdminConejoList({
  conejos, loading, onEdit, onDelete, onRefresh, onToggleVisible, onToggleDisponibilidad,
}: AdminConejoListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategoria, setSelectedCategoria] = useState<string | null>(null);
  const [updatingVisible, setUpdatingVisible] = useState<string | null>(null);
  const [updatingDisponibilidad, setUpdatingDisponibilidad] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [conejoPreview, setConejoPreview] = useState<Conejo | null>(null);
  const itemsPerPage = 10;

  const filteredConejos = useMemo(() =>
    conejos.filter((c) => {
      const term = searchTerm.toLowerCase();
      const matchesSearch =
        c.id.toLowerCase().includes(term) ||
        c.raza.toLowerCase().includes(term) ||
        c.sexo.toLowerCase().includes(term) ||
        ((c as any).nombre || "").toLowerCase().includes(term);
      const cat = c.categoria || (c.reproductor ? "reproductor" : "ventas");
      const matchesCat = !selectedCategoria || cat === selectedCategoria;
      return matchesSearch && matchesCat;
    }), [conejos, searchTerm, selectedCategoria]);

  const totalPages = Math.ceil(filteredConejos.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedConejos = filteredConejos.slice(startIndex, startIndex + itemsPerPage);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, selectedCategoria]);
  useEffect(() => { if (currentPage > totalPages && totalPages > 0) setCurrentPage(1); }, [totalPages, currentPage]);

  const formatoCLP = (v: number) =>
    new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(v);

  const FILTER_CATS = [
    { value: null,          label: "Todos",      emoji: "🐰", activeClass: "bg-gray-700 text-white border-gray-800" },
    { value: "ventas",      label: "Ventas",     emoji: "🛒", activeClass: "bg-blue-500 text-white border-blue-600" },
    { value: "reproductor", label: "Reproductor",emoji: "🐇", activeClass: "bg-violet-500 text-white border-violet-600" },
    { value: "padre",       label: "Padre",      emoji: "♂️", activeClass: "bg-emerald-500 text-white border-emerald-600" },
    { value: "madre",       label: "Madre",      emoji: "♀️", activeClass: "bg-rose-500 text-white border-rose-600" },
  ] as const;

  const CAT_BADGE: Record<string, { label: string; cls: string }> = {
    ventas:      { label: "Ventas",      cls: "bg-blue-100 text-blue-700 border-blue-200" },
    reproductor: { label: "Reproductor", cls: "bg-violet-100 text-violet-700 border-violet-200" },
    padre:       { label: "Padre",       cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
    madre:       { label: "Madre",       cls: "bg-rose-100 text-rose-700 border-rose-200" },
  };

  const handleToggleVisible = async (c: Conejo) => {
    setUpdatingVisible(c.id);
    try { await onToggleVisible(c.id, !c.visible); } finally { setUpdatingVisible(null); }
  };

  const handleToggleDisponibilidad = async (c: Conejo) => {
    // Disponible (o apartado vencido) → no disponible; reservado o no disponible → disponible
    const nueva = estaDisponible(c) ? "no Disponible" : "Disponible";
    setUpdatingDisponibilidad(c.id);
    try { await onToggleDisponibilidad(c.id, nueva); } finally { setUpdatingDisponibilidad(null); }
  };

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) { setCurrentPage(page); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando conejitos...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <AdminReservas conejos={conejos} onCambiar={onToggleDisponibilidad} onRecargar={onRefresh} />
    <Card>
      <CardHeader className="pb-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por ID, nombre, raza o sexo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{filteredConejos.length} conejos</span>
            <Button variant="outline" size="sm" onClick={onRefresh}>
              <RefreshCw className="h-4 w-4 mr-1.5" /> Actualizar
            </Button>
          </div>
        </div>

        {/* Filtro por categoría */}
        <div className="flex flex-wrap gap-2">
          {FILTER_CATS.map(({ value, label, emoji, activeClass }) => {
            const isActive = selectedCategoria === value;
            const count = value === null
              ? conejos.length
              : conejos.filter((c) => (c.categoria || (c.reproductor ? "reproductor" : "ventas")) === value).length;
            return (
              <button
                key={String(value)}
                type="button"
                onClick={() => setSelectedCategoria(value)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all duration-150",
                  isActive ? activeClass : "border-border bg-muted text-muted-foreground hover:border-primary hover:text-foreground"
                )}
              >
                <span>{emoji}</span>
                {label}
                <span className={cn("ml-0.5 px-1.5 py-0.5 rounded-full text-[10px]", isActive ? "bg-white/20" : "bg-muted-foreground/15")}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Vista Desktop */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {["Foto", "ID", "Raza", "Sexo", "Precio", "Nacimiento", "Estado", "Tipo", "Visible", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedConejos.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-muted-foreground">No se encontraron conejitos</td>
                </tr>
              ) : paginatedConejos.map((c) => (
                <tr key={c.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2">
                    <Miniatura conejo={c} onClick={() => setConejoPreview(c)} />
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-foreground">
                    {c.id}
                    {c.nombre && <span className="block font-sans text-xs font-normal text-muted-foreground">{c.nombre}</span>}
                  </td>
                  <td className="px-4 py-3 text-foreground">{c.raza}</td>
                  <td className="px-4 py-3 text-muted-foreground">{c.sexo}</td>
                  <td className="px-4 py-3 font-semibold text-primary">
                    {formatoCLP(c.precio)}
                    {c.tieneDescuento && (
                      <span className="ml-1.5 text-xs text-destructive">-{(c as any).porcentajeDescuento ?? 30}%</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{c.fechaNacimiento}</td>
                  <td className="px-4 py-3">
                    <EstadoBadge conejo={c} />
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const cat = c.categoria || (c.reproductor ? "reproductor" : "ventas");
                      const b = CAT_BADGE[cat] ?? CAT_BADGE["ventas"];
                      return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border", b.cls)}>{b.label}</span>;
                    })()}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={c.visible ? "default" : "outline"} className={!c.visible ? "text-muted-foreground" : ""}>
                      {c.visible ? "Sí" : "No"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Button variant="outline" size="icon" onClick={() => setConejoPreview(c)} title="Ver conejito">
                        <ScanSearch className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline" size="icon"
                        onClick={() => handleToggleDisponibilidad(c)}
                        disabled={updatingDisponibilidad === c.id}
                        title={estaDisponible(c) ? "Marcar no disponible" : "Marcar disponible"}
                        className={estaDisponible(c) ? "text-destructive hover:text-destructive hover:bg-destructive/10" : "text-primary hover:bg-primary/10"}
                      >
                        {updatingDisponibilidad === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : estaDisponible(c) ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="outline" size="icon"
                        onClick={() => handleToggleVisible(c)}
                        disabled={updatingVisible === c.id}
                        title={c.visible ? "Ocultar del catálogo" : "Mostrar en catálogo"}
                        className={c.visible ? "text-amber-500 hover:bg-amber-500/10" : "text-primary hover:bg-primary/10"}
                      >
                        {updatingVisible === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : c.visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => onEdit(c)} title="Editar">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => onDelete(c.id)} title="Eliminar" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Vista Mobile */}
        <div className="md:hidden divide-y divide-border">
          {paginatedConejos.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">No se encontraron conejitos</div>
          ) : paginatedConejos.map((c) => (
            <div key={c.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <Miniatura conejo={c} size="h-14 w-14" onClick={() => setConejoPreview(c)} />
                  <div>
                    <p className="font-mono font-bold text-foreground">{c.id}</p>
                    {c.nombre && <p className="text-xs text-muted-foreground">{c.nombre}</p>}
                    <p className="text-sm text-muted-foreground">{c.raza} · {c.sexo}</p>
                  </div>
                </div>
                <div className="flex gap-1.5 flex-wrap justify-end">
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setConejoPreview(c)} title="Ver conejito">
                    <ScanSearch className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleToggleDisponibilidad(c)} disabled={updatingDisponibilidad === c.id} title={estaDisponible(c) ? "Marcar no disponible" : "Marcar disponible"}>
                    {updatingDisponibilidad === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : estaDisponible(c) ? <XCircle className="h-3.5 w-3.5 text-destructive" /> : <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleToggleVisible(c)} disabled={updatingVisible === c.id} title={c.visible ? "Ocultar" : "Mostrar"}>
                    {updatingVisible === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : c.visible ? <EyeOff className="h-3.5 w-3.5 text-amber-500" /> : <Eye className="h-3.5 w-3.5 text-primary" />}
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => onEdit(c)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => onDelete(c.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Precio: </span><span className="font-semibold text-primary">{formatoCLP(c.precio)}</span></div>
                <div><span className="text-muted-foreground">Nacimiento: </span><span className="text-foreground">{c.fechaNacimiento}</span></div>
                <div className="flex items-center gap-1.5"><span className="text-muted-foreground">Estado:</span><EstadoBadge conejo={c} className="text-xs" /></div>
                <div className="flex items-center gap-1.5"><span className="text-muted-foreground">Visible:</span><Badge variant={c.visible ? "default" : "outline"} className="text-xs">{c.visible ? "Sí" : "No"}</Badge></div>
                <div className="flex items-center gap-1.5 col-span-2">
                  <span className="text-muted-foreground">Categoría:</span>
                  {(() => {
                    const cat = c.categoria || (c.reproductor ? "reproductor" : "ventas");
                    const b = CAT_BADGE[cat] ?? CAT_BADGE["ventas"];
                    return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border", b.cls)}>{b.label}</span>;
                  })()}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Paginador */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              {startIndex + 1}–{Math.min(startIndex + itemsPerPage, filteredConejos.length)} de {filteredConejos.length}
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let p = totalPages <= 5 ? i + 1 : currentPage <= 3 ? i + 1 : currentPage >= totalPages - 2 ? totalPages - 4 + i : currentPage - 2 + i;
                return (
                  <Button key={p} variant={currentPage === p ? "default" : "outline"} size="icon" onClick={() => goToPage(p)}>
                    {p}
                  </Button>
                );
              })}
              <Button variant="outline" size="icon" onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      {conejoPreview && (
        <ConejoPreviewModal
          key={conejoPreview.id}
          conejo={conejoPreview}
          onClose={() => setConejoPreview(null)}
        />
      )}
    </Card>
    </>
  );
}
