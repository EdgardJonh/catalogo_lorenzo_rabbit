"use client";
/**
 * Editor de la página web (criaderolorenzo.cl): imágenes y textos del hero
 * y de la ventana emergente. Se guarda en la tabla `configuracion`.
 */
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { adminFetch } from "@/lib/adminFetch";
import { toast } from "sonner";
import {
  Loader2, Save, ImageUp, Trash2, ArrowUp, ArrowDown, Plus, ChevronDown,
  RotateCcw, ExternalLink, Images, MessageSquareText, Phone, X,
} from "lucide-react";
import { Etiqueta, Pastillas, Seccion, campoSuave, textareaSuave } from "./formDesign";
import {
  CLAVE_HERO, CLAVE_POPUP, ENLACES_RAZA, HERO_INICIAL, LANDING_URL, POPUP_INICIAL,
  PopupLanding, SlideHero, normalizarHero, normalizarPopup, urlImagenLanding,
} from "./landing";

type Pestana = "hero" | "popup";

/* ───────────── Imágenes ───────────── */

/** Reduce la foto y la pasa a WebP antes de subirla (las fotos de cámara pesan varios MB). */
async function optimizarImagen(file: File, maxLado: number): Promise<{ blob: Blob; ext: string }> {
  try {
    const bitmap = await createImageBitmap(file);
    const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.82));
    if (blob && blob.type === "image/webp") return { blob, ext: "webp" };
  } catch {
    // Formato que el navegador no sabe leer: se sube tal cual
  }
  return { blob: file, ext: file.name.split(".").pop()?.toLowerCase() || "jpg" };
}

async function subirImagen(file: File, prefijo: string, maxLado: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen");
  const { blob, ext } = await optimizarImagen(file, maxLado);
  const body = new FormData();
  body.append("file", blob, `${prefijo}.${ext}`);
  body.append("path", `landing/${prefijo}-${Date.now()}.${ext}`);
  const res = await adminFetch("/api/upload", { method: "POST", body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.url) throw new Error(json?.error || "No se pudo subir la imagen");
  return json.url;
}

/** Miniatura con botón para cambiar la imagen */
function SelectorImagen({
  src, prefijo, maxLado, onChange, className, alto = "h-40",
}: {
  src: string;
  prefijo: string;
  maxLado: number;
  onChange: (url: string) => void;
  className?: string;
  alto?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => setError(false), [src]);

  const elegir = async (file?: File) => {
    if (!file) return;
    setSubiendo(true);
    try {
      onChange(await subirImagen(file, prefijo, maxLado));
      toast.success("Imagen subida. Recuerda guardar los cambios.");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubiendo(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-border bg-muted", alto, className)}>
      {src && !error ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={urlImagenLanding(src)} alt="" className="h-full w-full object-cover" onError={() => setError(true)} />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
          {src ? "No se pudo cargar la imagen" : "Sin imagen"}
        </div>
      )}
      <button
        type="button"
        disabled={subiendo}
        onClick={() => inputRef.current?.click()}
        className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/80 disabled:cursor-wait"
      >
        {subiendo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageUp className="h-3.5 w-3.5" />}
        {subiendo ? "Subiendo..." : "Cambiar imagen"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => elegir(e.target.files?.[0])}
      />
    </div>
  );
}

/* ───────────── Guardado ───────────── */

async function guardarClave(clave: string, valor: unknown) {
  const res = await adminFetch("/api/configuracion", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clave, valor }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || "Error al guardar");
}

function BarraGuardar({
  cambios, guardando, onGuardar, onDescartar, onRestaurar,
}: {
  cambios: boolean;
  guardando: boolean;
  onGuardar: () => void;
  onDescartar: () => void;
  onRestaurar: () => void;
}) {
  return (
    <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 flex flex-wrap items-center gap-3 border-t border-border bg-card/95 px-6 py-3 backdrop-blur">
      <Button type="button" variant="ghost" size="sm" onClick={onRestaurar} className="text-muted-foreground">
        <RotateCcw className="mr-1.5 h-4 w-4" /> Volver al contenido original
      </Button>
      <div className="ml-auto flex items-center gap-3">
        {cambios && <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Cambios sin guardar</span>}
        <Button type="button" variant="outline" disabled={!cambios || guardando} onClick={onDescartar} className="rounded-full">
          Descartar
        </Button>
        <Button
          type="button"
          disabled={!cambios || guardando}
          onClick={onGuardar}
          className="rounded-full bg-violet-600 px-5 text-white hover:bg-violet-700"
        >
          {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Publicar cambios
        </Button>
      </div>
    </div>
  );
}

/* ───────────── Hero ───────────── */

function EditorHero({ inicial, onGuardado }: { inicial: SlideHero[]; onGuardado: (s: SlideHero[]) => void }) {
  const [slides, setSlides] = useState<SlideHero[]>(inicial);
  const [abierta, setAbierta] = useState<string | null>(inicial[0]?.id ?? null);
  const [guardando, setGuardando] = useState(false);

  const cambios = JSON.stringify(slides) !== JSON.stringify(inicial);

  const editar = (i: number, cambio: Partial<SlideHero>) =>
    setSlides((prev) => prev.map((s, j) => (j === i ? { ...s, ...cambio } : s)));

  const mover = (i: number, d: -1 | 1) =>
    setSlides((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const copia = [...prev];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });

  const quitar = (i: number) => {
    if (slides.length <= 1) { toast.error("El hero necesita al menos una imagen"); return; }
    setSlides((prev) => prev.filter((_, j) => j !== i));
  };

  const agregar = () => {
    if (slides.length >= 10) { toast.error("Máximo 10 imágenes en el hero"); return; }
    const id = `slide-${Date.now()}`;
    setSlides((prev) => [
      ...prev,
      { id, imagen: "", etiqueta: "", titulo: ["Nuevo", "título"], descripcion: "", tarjeta: "" },
    ]);
    setAbierta(id);
  };

  const guardar = async () => {
    const sinImagen = slides.findIndex((s) => !s.imagen);
    if (sinImagen >= 0) {
      setAbierta(slides[sinImagen].id);
      toast.error(`La diapositiva ${sinImagen + 1} no tiene imagen`);
      return;
    }
    setGuardando(true);
    try {
      await guardarClave(CLAVE_HERO, slides);
      onGuardado(slides);
      toast.success("Hero actualizado en la página web");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <Seccion
        titulo="Diapositivas del hero"
        icono={<Images />}
        descripcion="Cambian solas cada 7 segundos. La primera es la que se ve al entrar. Las fotos se optimizan al subirlas (horizontales, idealmente 1920 px de ancho)."
        extra={
          <Button type="button" size="sm" variant="outline" onClick={agregar} className="shrink-0 rounded-full">
            <Plus className="mr-1 h-4 w-4" /> Agregar
          </Button>
        }
      >
        <ol className="space-y-3">
          {slides.map((s, i) => {
            const open = abierta === s.id;
            return (
              <li key={s.id} className={cn("rounded-2xl border bg-background transition-colors", open ? "border-violet-300 dark:border-violet-700" : "border-border")}>
                {/* Resumen */}
                <div className="flex items-center gap-3 p-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                    {i + 1}
                  </span>
                  <button type="button" onClick={() => setAbierta(open ? null : s.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                      {s.imagen && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={urlImagenLanding(s.imagen)} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-bold uppercase tracking-tight">{s.titulo.filter(Boolean).join(" ") || "Sin título"}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.etiqueta || "Sin etiqueta"}</p>
                    </div>
                    <ChevronDown className={cn("ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                  </button>
                  <div className="flex shrink-0 items-center">
                    <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => mover(i, -1)} title="Subir">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" disabled={i === slides.length - 1} onClick={() => mover(i, 1)} title="Bajar">
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" onClick={() => quitar(i)} title="Quitar" className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Detalle */}
                {open && (
                  <div className="grid gap-5 border-t border-border p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <div className="space-y-3">
                      <SelectorImagen
                        src={s.imagen}
                        prefijo={`hero-${i + 1}`}
                        maxLado={1920}
                        alto="h-48"
                        onChange={(url) => editar(i, { imagen: url })}
                      />
                      <div>
                        <Etiqueta htmlFor={`tarjeta-${s.id}`}>Texto de la tarjeta</Etiqueta>
                        <input
                          id={`tarjeta-${s.id}`}
                          className={campoSuave}
                          value={s.tarjeta}
                          maxLength={40}
                          placeholder="Dócil y cariñoso"
                          onChange={(e) => editar(i, { tarjeta: e.target.value })}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">Aparece en la miniatura cuando no es la diapositiva activa.</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <Etiqueta htmlFor={`etiqueta-${s.id}`}>Etiqueta superior</Etiqueta>
                        <input
                          id={`etiqueta-${s.id}`}
                          className={campoSuave}
                          value={s.etiqueta}
                          maxLength={80}
                          placeholder="Raza · Orejas caídas"
                          onChange={(e) => editar(i, { etiqueta: e.target.value })}
                        />
                      </div>
                      <div>
                        <Etiqueta requerido>Título grande (dos líneas)</Etiqueta>
                        <div className="grid grid-cols-2 gap-2">
                          {[0, 1].map((linea) => (
                            <input
                              key={linea}
                              aria-label={`Título, línea ${linea + 1}`}
                              className={cn(campoSuave, "font-bold uppercase")}
                              value={s.titulo[linea]}
                              maxLength={30}
                              onChange={(e) => {
                                const titulo: [string, string] = [...s.titulo];
                                titulo[linea] = e.target.value;
                                editar(i, { titulo });
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <Etiqueta htmlFor={`desc-${s.id}`}>Descripción</Etiqueta>
                        <textarea
                          id={`desc-${s.id}`}
                          rows={3}
                          maxLength={300}
                          className={textareaSuave}
                          value={s.descripcion}
                          onChange={(e) => editar(i, { descripcion: e.target.value })}
                        />
                        <p className="mt-1 text-right text-xs text-muted-foreground">{s.descripcion.length}/300</p>
                      </div>
                      <div>
                        <Etiqueta>Segundo botón</Etiqueta>
                        <Pastillas
                          opciones={ENLACES_RAZA.map((o) => ({ value: o.valor, label: o.etiqueta }))}
                          valor={s.enlace ?? ""}
                          onChange={(v) => editar(i, { enlace: v || undefined })}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </Seccion>

      <BarraGuardar
        cambios={cambios}
        guardando={guardando}
        onGuardar={guardar}
        onDescartar={() => setSlides(inicial)}
        onRestaurar={() => { setSlides(HERO_INICIAL); setAbierta(HERO_INICIAL[0].id); }}
      />
    </>
  );
}

/* ───────────── Ventana emergente ───────────── */

/** **palabra** → negrita (mismo formato que usa la landing) */
function TextoConNegritas({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(\*\*[^*]+\*\*)/g).map((parte, i) =>
        /^\*\*[^*]+\*\*$/.test(parte) ? <strong key={i}>{parte.slice(2, -2)}</strong> : <span key={i}>{parte}</span>
      )}
    </>
  );
}

function VistaPreviaPopup({ p, fecha }: { p: PopupLanding; fecha: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-white text-left shadow-xl ring-1 ring-black/5", !p.activo && "opacity-50")}>
      <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow">
        <X className="h-3.5 w-3.5 text-violet-700" />
      </span>
      <div className="relative flex items-center justify-center bg-gradient-to-br from-violet-700 to-violet-900 p-4 pb-10">
        {p.imagen ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={urlImagenLanding(p.imagen)} alt="" className="max-h-40 w-auto max-w-[70%] rounded-xl border-4 border-white object-cover shadow-xl" />
        ) : (
          <div className="flex h-32 w-40 items-center justify-center rounded-xl border-4 border-white/40 text-xs text-white/70">Sin imagen</div>
        )}
        {p.cartel && (
          <span className="absolute bottom-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-violet-700 shadow-lg">{p.cartel}</span>
        )}
      </div>
      <div className="bg-gradient-to-br from-white via-violet-50 to-violet-100 p-4 text-gray-900">
        {p.etiqueta && <span className="inline-block rounded-full bg-violet-700 px-3 py-1 text-[10px] font-bold text-white">{p.etiqueta}</span>}
        {p.subtitulo && <p className="mt-2 text-xs font-bold text-violet-700">{p.subtitulo}</p>}
        <p className="mt-2 text-xl font-extrabold leading-tight">
          {p.titulo}
          {p.mostrarFecha && <><br /><span className="text-violet-700">{fecha || "¡Muy pronto!"}</span></>}
        </p>
        {p.texto && <p className="mt-2 whitespace-pre-line text-xs leading-5 text-gray-600"><TextoConNegritas texto={p.texto} /></p>}
        <div className="mt-3 flex gap-2">
          <span className="rounded-full bg-violet-700 px-3 py-1.5 text-[10px] font-bold text-white">Ver Catálogo</span>
          <span className="rounded-full border border-violet-700 px-3 py-1.5 text-[10px] font-bold text-violet-700">WhatsApp</span>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-violet-700"><Phone className="h-3.5 w-3.5" /> +56 9 6270 2742</p>
      </div>
    </div>
  );
}

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const fechaLegible = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]}` : "";
};

function EditorPopup({
  inicial, fechaCamada, onGuardado,
}: {
  inicial: PopupLanding;
  fechaCamada: string;
  onGuardado: (p: PopupLanding) => void;
}) {
  const [p, setP] = useState<PopupLanding>(inicial);
  const [guardando, setGuardando] = useState(false);
  const cambios = JSON.stringify(p) !== JSON.stringify(inicial);
  const set = (cambio: Partial<PopupLanding>) => setP((prev) => ({ ...prev, ...cambio }));

  const guardar = async () => {
    setGuardando(true);
    try {
      await guardarClave(CLAVE_POPUP, p);
      onGuardado(p);
      toast.success("Ventana emergente actualizada en la página web");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const campo = (clave: "etiqueta" | "subtitulo" | "titulo" | "cartel", etiqueta: string, max: number, ayuda?: string) => (
    <div>
      <Etiqueta htmlFor={`popup-${clave}`}>{etiqueta}</Etiqueta>
      <input
        id={`popup-${clave}`}
        className={campoSuave}
        value={p[clave]}
        maxLength={max}
        onChange={(e) => set({ [clave]: e.target.value })}
      />
      {ayuda && <p className="mt-1 text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-muted/30 p-4">
            <div>
              <p className="font-semibold">Mostrar la ventana al entrar</p>
              <p className="text-xs text-muted-foreground">Si la apagas, los visitantes no verán el aviso.</p>
            </div>
            <Switch checked={p.activo} onCheckedChange={(v) => set({ activo: v })} aria-label="Mostrar ventana emergente" />
          </div>

          <Seccion titulo="Textos" icono={<MessageSquareText />}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {campo("etiqueta", "Etiqueta", 60)}
                {campo("subtitulo", "Línea de razas", 120)}
              </div>
              {campo("titulo", "Título", 120)}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">Mostrar la fecha de la próxima camada</p>
                  <p className="text-xs text-muted-foreground">
                    {fechaCamada ? `Ahora: ${fechaLegible(fechaCamada)}` : "Sin fecha: se muestra «¡Muy pronto!»"} · se cambia en Configuración
                  </p>
                </div>
                <Switch checked={p.mostrarFecha} onCheckedChange={(v) => set({ mostrarFecha: v })} aria-label="Mostrar fecha" />
              </div>
              <div>
                <Etiqueta htmlFor="popup-texto">Mensaje</Etiqueta>
                <textarea
                  id="popup-texto"
                  rows={4}
                  maxLength={800}
                  className={textareaSuave}
                  value={p.texto}
                  onChange={(e) => set({ texto: e.target.value })}
                />
                <p className="mt-1 flex justify-between gap-2 text-xs text-muted-foreground">
                  <span>Escribe **así** para poner una palabra en negrita. Los saltos de línea se respetan.</span>
                  <span className="shrink-0">{p.texto.length}/800</span>
                </p>
              </div>
            </div>
          </Seccion>

          <Seccion titulo="Imagen" icono={<Images />}>
            <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <SelectorImagen src={p.imagen} prefijo="popup" maxLado={1000} alto="h-48" onChange={(url) => set({ imagen: url })} />
              <div className="space-y-4">
                {campo("cartel", "Cartel sobre la imagen", 40, "Déjalo vacío para no mostrarlo.")}
              </div>
            </div>
          </Seccion>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Vista previa</p>
          <div className="lg:sticky lg:top-0">
            <VistaPreviaPopup p={p} fecha={fechaLegible(fechaCamada)} />
            {!p.activo && <p className="mt-2 text-center text-xs text-muted-foreground">La ventana está apagada</p>}
          </div>
        </div>
      </div>

      <BarraGuardar
        cambios={cambios}
        guardando={guardando}
        onGuardar={guardar}
        onDescartar={() => setP(inicial)}
        onRestaurar={() => setP(POPUP_INICIAL)}
      />
    </>
  );
}

/* ───────────── Contenedor ───────────── */

export default function AdminLandingPage({ supabase }: { supabase: SupabaseClient }) {
  const [pestana, setPestana] = useState<Pestana>("hero");
  const [hero, setHero] = useState<SlideHero[] | null>(null);
  const [popup, setPopup] = useState<PopupLanding | null>(null);
  const [fechaCamada, setFechaCamada] = useState("");

  useEffect(() => {
    const cargar = async () => {
      const { data, error } = await supabase
        .from("configuracion")
        .select("clave, valor")
        .in("clave", [CLAVE_HERO, CLAVE_POPUP, "fecha_proxima_camada"]);
      if (error) toast.error("Error al cargar la página web: " + error.message);
      const config = Object.fromEntries((data || []).map((r) => [r.clave, r.valor as string | null]));
      const leer = (v?: string | null) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
      setHero(normalizarHero(leer(config[CLAVE_HERO])) ?? HERO_INICIAL);
      setPopup(normalizarPopup(leer(config[CLAVE_POPUP])) ?? POPUP_INICIAL);
      setFechaCamada(config.fecha_proxima_camada || "");
    };
    cargar();
  }, [supabase]);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Página web</h1>
          <p className="text-sm text-muted-foreground">Imágenes y textos de criaderolorenzo.cl. Los cambios se ven al recargar la página.</p>
        </div>
        <a
          href={LANDING_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:underline dark:text-violet-400"
        >
          Ver página <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <Pastillas
        opciones={[
          { value: "hero", label: "Hero (portada)" },
          { value: "popup", label: "Ventana emergente" },
        ]}
        valor={pestana}
        onChange={setPestana}
      />

      <Card className="rounded-3xl">
        <CardContent className="p-6">
          {!hero || !popup ? (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
            </div>
          ) : (
            // Ambos editores quedan montados para no perder cambios al cambiar de pestaña
            <>
              <div hidden={pestana !== "hero"}>
                <EditorHero key={JSON.stringify(hero)} inicial={hero} onGuardado={setHero} />
              </div>
              <div hidden={pestana !== "popup"}>
                <EditorPopup key={JSON.stringify(popup)} inicial={popup} fechaCamada={fechaCamada} onGuardado={setPopup} />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
