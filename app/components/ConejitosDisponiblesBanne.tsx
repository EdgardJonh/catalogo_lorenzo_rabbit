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
    <div className={`${roboto.className} w-full flex items-center justify-center py-8 md:py-10 px-4 bg-gradient-to-r from-violet-900 via-fuchsia-800 to-pink-700 rounded-3xl shadow-2xl`}>
      <div className="backdrop-blur-md bg-white/10 border border-white/20 rounded-2xl px-6 py-8 md:px-10 max-w-3xl w-full text-center">
        <span className="inline-block text-5xl animate-bounce" aria-hidden="true">🐰</span>

        <h1 className="mt-3 text-3xl md:text-5xl font-extrabold text-white tracking-wide leading-tight text-balance">
          ¡Próximamente conejitos disponibles!
        </h1>

        <p className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-yellow-300 text-violet-950 text-lg md:text-2xl font-bold shadow-lg">
          {fecha ? (
            <>
              <span aria-hidden="true">📅</span>
              {fecha.texto}
              {fecha.mes === 11 && <span aria-hidden="true">🎄</span>}
            </>
          ) : (
            "¡Muy pronto!"
          )}
        </p>
      </div>
    </div>
  );
}
