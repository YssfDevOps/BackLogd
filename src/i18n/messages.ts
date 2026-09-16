import type { LocaleId } from '../domain/types';

export type MessageKey = keyof typeof EN;

const EN = {
  navHome: 'Home',
  navTv: 'TV Shows',
  navMovies: 'Movies',
  navGames: 'Games',
  navUpcoming: 'Upcoming',
  navAdd: 'Search / Add',
  navShelves: 'Shelves',
  navStats: 'Statistics',
  navSettings: 'Settings',
  navGlance: 'Glance',
  navMore: 'More',
  themeDark: 'Dark',
  themeLight: 'Light',
  themeGroup: 'Color theme',
  offline:
    "You're offline — your library still works. Search and metadata refresh need a connection.",
  jumpHint: 'Press ⌘ / Ctrl + K to jump anywhere.',
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  appearance: 'Appearance',
  language: 'Language',
  languageSystem: 'System',
  languageEn: 'English',
  languageEs: 'Español',
  accent: 'Accent color',
  hideSpecials: 'Hide TV specials by default',
  hideSpecialsHint: 'Season 0 stays off the episode grid until you show it on a title.',
  searchAll: 'All',
  searchAllHint: 'TV, movies, and games',
  searchTvHint: 'Series from TMDB',
  searchMovieHint: 'Films from TMDB',
  searchGameHint: 'Games from RAWG',
  addTitle: 'Search & Add',
  addSubtitle: 'Find a title from a provider, or add a custom entry you already own.',
  duplicates: 'Duplicates',
  duplicatesHint: 'Same title added twice — merge keeps your progress, tags, and the better art.',
  merge: 'Merge into this',
  merged: 'Merged duplicates.',
  noDuplicates: 'No duplicate titles in this library.',
  shareCard: 'Save poster card',
  sharing: 'Saving…',
  shareFailed: 'Could not build the image. Try again.',
  watchedUpTo: 'Watched up to here',
  setCurrent: 'Set as current',
  showSpecials: 'Show specials',
  hideSpecialsAction: 'Hide specials',
  calendarMonth: 'Month',
  calendarWeek: 'Week',
  calendarList: 'List',
  glanceContinue: 'Continue',
  glanceWaiting: 'Waiting',
  glanceUpcoming: 'Upcoming',
  glanceEmpty: 'Add a title to fill this glance.',
  sets: 'Sets',
  setsLede: 'Movie collections and game series from TMDB and RAWG — Dune, John Wick, and the rest.',
  noSets: 'Refresh a movie in a franchise or a game in a series to fill this.',
  openSet: 'Open',
  allTypes: 'All types',
  searchEverywhere: 'Search TMDB and RAWG…',
  searchLibrary: 'Search TV, movies, and games…',
  alreadyInLibrary: 'Already in your library.',
  searchIdleAll: 'Start typing to search TMDB and RAWG.',
} as const;

const ES: Record<MessageKey, string> = {
  navHome: 'Inicio',
  navTv: 'Series',
  navMovies: 'Películas',
  navGames: 'Juegos',
  navUpcoming: 'Próximos',
  navAdd: 'Buscar / Añadir',
  navShelves: 'Estantes',
  navStats: 'Estadísticas',
  navSettings: 'Ajustes',
  navGlance: 'Resumen',
  navMore: 'Más',
  themeDark: 'Oscuro',
  themeLight: 'Claro',
  themeGroup: 'Tema',
  offline:
    'Estás sin conexión — tu biblioteca sigue funcionando. Buscar y actualizar metadatos necesitan internet.',
  jumpHint: 'Pulsa ⌘ / Ctrl + K para ir a cualquier sitio.',
  openMenu: 'Abrir menú',
  closeMenu: 'Cerrar menú',
  appearance: 'Apariencia',
  language: 'Idioma',
  languageSystem: 'Sistema',
  languageEn: 'English',
  languageEs: 'Español',
  accent: 'Color de acento',
  hideSpecials: 'Ocultar especiales de TV por defecto',
  hideSpecialsHint: 'La temporada 0 no aparece en la parrilla hasta que la muestres en un título.',
  searchAll: 'Todo',
  searchAllHint: 'Series, películas y juegos',
  searchTvHint: 'Series de TMDB',
  searchMovieHint: 'Películas de TMDB',
  searchGameHint: 'Juegos de RAWG',
  addTitle: 'Buscar y añadir',
  addSubtitle: 'Encuentra un título en un proveedor, o añade una entrada propia.',
  duplicates: 'Duplicados',
  duplicatesHint:
    'El mismo título dos veces — al fusionar se conservan progreso, etiquetas y el mejor arte.',
  merge: 'Fusionar aquí',
  merged: 'Duplicados fusionados.',
  noDuplicates: 'No hay títulos duplicados.',
  shareCard: 'Guardar tarjeta',
  sharing: 'Guardando…',
  shareFailed: 'No se pudo crear la imagen. Inténtalo de nuevo.',
  watchedUpTo: 'Visto hasta aquí',
  setCurrent: 'Marcar actual',
  showSpecials: 'Mostrar especiales',
  hideSpecialsAction: 'Ocultar especiales',
  calendarMonth: 'Mes',
  calendarWeek: 'Semana',
  calendarList: 'Lista',
  glanceContinue: 'Continuar',
  glanceWaiting: 'Esperando',
  glanceUpcoming: 'Próximos',
  glanceEmpty: 'Añade un título para llenar este resumen.',
  sets: 'Sagas',
  setsLede: 'Colecciones de cine y sagas de juegos de TMDB y RAWG.',
  noSets: 'Actualiza una película de una saga o un juego de una serie para llenar esto.',
  openSet: 'Abrir',
  allTypes: 'Todos',
  searchEverywhere: 'Buscar en TMDB y RAWG…',
  searchLibrary: 'Buscar series, películas y juegos…',
  alreadyInLibrary: 'Ya está en tu biblioteca.',
  searchIdleAll: 'Empieza a escribir para buscar en TMDB y RAWG.',
};

const TABLES: Record<'en' | 'es', Record<MessageKey, string>> = { en: EN, es: ES };

export function resolveLocale(locale: LocaleId | undefined): 'en' | 'es' {
  if (locale === 'en' || locale === 'es') return locale;
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('es')) {
    return 'es';
  }
  return 'en';
}

export function t(locale: LocaleId | undefined, key: MessageKey): string {
  return TABLES[resolveLocale(locale)][key] ?? EN[key];
}

export function bcp47(locale: LocaleId | undefined): string {
  return resolveLocale(locale) === 'es' ? 'es' : 'en';
}
