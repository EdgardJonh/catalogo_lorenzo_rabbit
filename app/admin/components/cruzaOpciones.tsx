import { Conejo, Cruza } from "../../../lib/supabase";

/** Nombre del conejo, o su ID si no tiene nombre */
const nombreDe = (id: string, conejosMap: Map<string, Conejo>) => conejosMap.get(id)?.nombre || id;

/** Texto corto de una cruza, para el select cerrado: "001 · Copito × Nieve · 01-12-2026" */
export const etiquetaCruza = (c: Cruza, conejosMap: Map<string, Conejo>) =>
  `${c.id} · ${nombreDe(c.idPadre, conejosMap)} × ${nombreDe(c.idMadre, conejosMap)} · ${c.fechaCruza}`;

/** Mapa valor → etiqueta, para el prop `items` del <Select> */
export const itemsCruzas = (cruzas: Cruza[], conejosMap: Map<string, Conejo>) =>
  Object.fromEntries(cruzas.map((c) => [c.id, etiquetaCruza(c, conejosMap)]));

/** Opción de la lista desplegable: padre y madre por nombre, con ID y fecha debajo */
export function OpcionCruza({ cruza, conejosMap }: { cruza: Cruza; conejosMap: Map<string, Conejo> }) {
  return (
    <span className="flex flex-col py-0.5 leading-tight">
      <span className="font-medium text-foreground">
        ♂ {nombreDe(cruza.idPadre, conejosMap)} <span className="text-muted-foreground">×</span> ♀ {nombreDe(cruza.idMadre, conejosMap)}
      </span>
      <span className="text-xs text-muted-foreground">Cruza {cruza.id} · {cruza.fechaCruza}</span>
    </span>
  );
}
