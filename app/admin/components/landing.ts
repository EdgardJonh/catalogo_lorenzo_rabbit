/**
 * Contenido editable de la landing (LandingPage_SurBunny / criaderolorenzo.cl).
 * Se guarda como JSON en la tabla `configuracion` (claves `landing_hero` y
 * `landing_popup`) y la landing lo lee al cargar. Si falta, la landing usa
 * su contenido de siempre, que es el mismo que está aquí como valor inicial.
 */

export const LANDING_URL = "https://criaderolorenzo.cl";

export const CLAVE_HERO = "landing_hero";
export const CLAVE_POPUP = "landing_popup";

export interface SlideHero {
  id: string;
  imagen: string;
  etiqueta: string;
  titulo: [string, string];
  descripcion: string;
  tarjeta: string;
  /** Ruta de la raza ("/raza/mini-lop") o vacío para "Ver razas" */
  enlace?: string;
}

export interface PopupLanding {
  /** Mostrar u ocultar la ventana emergente al entrar a la página */
  activo: boolean;
  etiqueta: string;
  subtitulo: string;
  titulo: string;
  /** Mostrar debajo del título la fecha de la próxima camada (pestaña Configuración) */
  mostrarFecha: boolean;
  /** Texto principal. **palabra** se muestra en negrita y los saltos de línea se respetan */
  texto: string;
  imagen: string;
  cartel: string;
}

export const ENLACES_RAZA = [
  { valor: "", etiqueta: "Sin raza (botón «Ver razas»)" },
  { valor: "/raza/mini-lop", etiqueta: "Mini Lop" },
  { valor: "/raza/holland-lop", etiqueta: "Holland Lop" },
  { valor: "/raza/fuzzy-lop", etiqueta: "Fuzzy Lop" },
];

export const HERO_INICIAL: SlideHero[] = [
  {
    id: "lorenzo",
    imagen: "/portada.jpeg",
    etiqueta: "Criadero en Osorno, Chile",
    titulo: ["Lorenzo", "Rabbit"],
    descripcion:
      "Criadero familiar de conejos Mini Lop, Holland Lop y Fuzzy Lop. Conejitos sanos, sociables y felices, criados con cariño en el sur de Chile.",
    tarjeta: "Nuestro criadero",
  },
  {
    id: "mini-lop",
    imagen: "/images/hero/mini-lop.webp",
    etiqueta: "Raza · Orejas caídas",
    titulo: ["Mini", "Lop"],
    descripcion:
      "Medianos, dóciles y cariñosos. Sus orejas caídas y su carácter tranquilo los hacen ideales para la familia.",
    tarjeta: "Dócil y cariñoso",
    enlace: "/raza/mini-lop",
  },
  {
    id: "holland-lop",
    imagen: "/images/hero/holland-lop.webp",
    etiqueta: "Raza · Tamaño compacto",
    titulo: ["Holland", "Lop"],
    descripcion:
      "Una de las razas más queridas: pequeños, juguetones y muy sociables. Perfectos para espacios reducidos.",
    tarjeta: "Juguetón y sociable",
    enlace: "/raza/holland-lop",
  },
  {
    id: "fuzzy-lop",
    imagen: "/images/hero/fuzzy-lop.webp",
    etiqueta: "Raza · Pelaje largo",
    titulo: ["Fuzzy", "Lop"],
    descripcion:
      "Pelaje largo, suave y esponjoso. Tiernos y tranquilos, para quienes buscan un compañero muy especial.",
    tarjeta: "Tierno y esponjoso",
    enlace: "/raza/fuzzy-lop",
  },
  {
    id: "osorno",
    imagen: "/images/hero/volcan-osorno.webp",
    etiqueta: "Región de Los Lagos",
    titulo: ["Sur de", "Chile"],
    descripcion:
      "Estamos en Osorno, a los pies del volcán. Coordina tu visita o retiro escribiéndonos por WhatsApp.",
    tarjeta: "Osorno, Chile",
  },
];

export const POPUP_INICIAL: PopupLanding = {
  activo: true,
  etiqueta: "🐰 Próximamente",
  subtitulo: "🐇 Mini Lop, Holland Lop, Fuzzy Lop",
  titulo: "Conejitos disponibles para:",
  mostrarFecha: true,
  texto: "Reserva nuestros hermosos **conejitos** desde nuestro catálogo.",
  imagen: "/images/baner.jpeg",
  cartel: "¡Reserva Hoy!",
};

/** Las imágenes que vienen con la landing usan rutas relativas a su dominio. */
export function urlImagenLanding(src: string): string {
  if (!src) return "";
  return src.startsWith("/") ? LANDING_URL + src : src;
}

const texto = (v: unknown, max = 400) => (typeof v === "string" ? v.slice(0, max) : "");

/** Limpia lo que venga de la base (o del formulario) para que tenga siempre la forma esperada. */
export function normalizarHero(valor: unknown): SlideHero[] | null {
  if (!Array.isArray(valor)) return null;
  const slides = valor
    .filter((s) => s && typeof s === "object")
    .map((s: any, i): SlideHero => {
      const titulo = Array.isArray(s.titulo) ? s.titulo : [];
      const enlace = texto(s.enlace, 100);
      return {
        id: texto(s.id, 60) || `slide-${i + 1}`,
        imagen: texto(s.imagen, 1000),
        etiqueta: texto(s.etiqueta, 80),
        titulo: [texto(titulo[0], 30), texto(titulo[1], 30)],
        descripcion: texto(s.descripcion, 300),
        tarjeta: texto(s.tarjeta, 40),
        ...(enlace ? { enlace } : {}),
      };
    })
    .filter((s) => s.imagen);
  return slides.length ? slides.slice(0, 10) : null;
}

export function normalizarPopup(valor: unknown): PopupLanding | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  const p = valor as Record<string, unknown>;
  return {
    activo: p.activo !== false,
    etiqueta: texto(p.etiqueta, 60),
    subtitulo: texto(p.subtitulo, 120),
    titulo: texto(p.titulo, 120),
    mostrarFecha: p.mostrarFecha !== false,
    texto: texto(p.texto, 800),
    imagen: texto(p.imagen, 1000),
    cartel: texto(p.cartel, 40),
  };
}
