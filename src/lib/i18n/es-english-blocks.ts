/**
 * The site's Spanish words that name a category of blocks outside a quote, as they read while the
 * blocks are English (./th-english-blocks.ts does the same for Thai; ADR 0061 D5). Every other
 * Spanish text needs nothing here: ./block-quotes.ts puts its quoted blocks in English.
 *
 * When one of these keys' Spanish changes in ./es.ts, change it here too.
 */
import type { WordKey } from './en';

export const ES_WITH_ENGLISH_BLOCKS: Readonly<Partial<Record<WordKey, string>>> = {
  'blocks.addedNewOwn':
    'MatPilot agregó {blocks} en un nuevo bloque tuyo, “{name}”, en la pestaña {tab}. Úsalo en main: Functions › {name}.',
  'blocks.pad.stale':
    'Conectado, pero el programa no está leyendo el control. Pon los bloques de Controller dentro de “repeat forever”.',
  'blocks.pad.endedUnread':
    'El control se conectó, pero el programa terminó sin leerlo. ¿Están los bloques de Controller dentro de “repeat forever”, unidos debajo de “use the controller”? Los bloques descoloridos no están unidos y no se ejecutan.',
  'hub.plot.emptyBlocks':
    'Todavía no hay nada que graficar. Pon un bloque “plot” (en Sensors) en tu programa y luego presiona Ejecutar.',
  'tabs.noFunctions':
    'La pestaña “{tab}” todavía no tiene funciones, así que no crea ningún archivo de Python. Agrega un bloque “define” de Functions.',
};
