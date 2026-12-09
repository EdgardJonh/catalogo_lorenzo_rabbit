import { inter } from "../../fonts";

/**
 * Clases para la lista desplegable de los <Select> del admin.
 * La lista se renderiza en un portal dentro de <body>, fuera del layout del admin,
 * así que no hereda la fuente Inter: se la aplicamos aquí junto con el tamaño y color.
 * Puede ser más ancha que el campo (sin salirse de la pantalla) para que no se corte el texto.
 */
export const listaDesplegableAdmin = `${inter.className} w-auto min-w-(--anchor-width) max-w-[min(32rem,calc(100vw-2rem))] max-h-72 text-sm text-popover-foreground`;
