import { roboto } from "../fonts";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-12-15" → "15 de diciembre 2026" (sin depender de la zona horaria). */
function formatearFecha(iso: string): { texto: string; mes: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [, yyyy, mm, dd] = m;
  const mes = Number(mm) - 1;
  if (mes < 0 || mes > 11) return null;
  return { texto: `${Number(dd)} de ${MESES[mes]} ${yyyy}`, mes };
}

interface ConejitosDisponiblesBannerProps {
  /** Fecha de la próxima camada en formato YYYY-MM-DD (configurada desde el admin). */
  fechaProximaCamada?: string | null;
}

export default function ConejitosDisponiblesBanner({ fechaProximaCamada }: ConejitosDisponiblesBannerProps) {
  const fecha = fechaProximaCamada ? formatearFecha(fechaProximaCamada) : null;

  return (
    <div className={`${roboto.className} w-full flex items-center justify-center py-10 px-4 bg-gradient-to-r from-violet-900 via-fuchsia-800 to-pink-700 rounded-3xl shadow-2xl`}>
      <div className="backdrop-blur-md bg-white/10 border border-white/20 rounded-2xl p-8 max-w-3xl w-full text-center">
        <div className="flex items-center justify-center mb-4">
          <span className="text-5xl animate-bounce">🐰</span>
        </div>

        <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-wide leading-tight">
          Proximamente, ¡Conejitos disponibles!
        </h1>

        <p className="mt-4 text-xl md:text-2xl font-semibold text-pink-100">
          Próxima camada{" "}
          <span className="text-yellow-300">
            {fecha ? `${fecha.texto}${fecha.mes === 11 ? " 🎄" : ""}` : "¡muy pronto!"}
          </span>
        </p>

        <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
          <span className="px-4 py-2 bg-white/20 text-white rounded-full text-sm md:text-base font-medium border border-white/20">
            🥕 Razas disponibles
          </span>

          <span className="px-4 py-2 bg-white/20 text-white rounded-full text-sm md:text-base font-medium border border-white/20">
            ❤️ Cuidados garantizados
          </span>

          <span className="px-4 py-2 bg-white/20 text-white rounded-full text-sm md:text-base font-medium border border-white/20">
            📍 Reserva anticipada
          </span>
        </div>
      </div>
    </div>
  );
}
