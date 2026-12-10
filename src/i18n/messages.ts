import type { LocaleId } from '../domain/types';

export type MessageKey = keyof typeof MESSAGES;

/** Every string in the interface: [English, Spanish]. */
const MESSAGES = {
  // Navigation
  navHome: ['Home', 'Inicio'],
  navTv: ['Shows', 'Series'],
  navMovies: ['Movies', 'Películas'],
  navCalendar: ['Calendar', 'Calendario'],
  navCollections: ['Collections', 'Colecciones'],
  navStats: ['Statistics', 'Estadísticas'],
  navSettings: ['Settings', 'Ajustes'],
  navSearch: ['Search and add', 'Buscar y añadir'],
  navMain: ['Main', 'Principal'],
  skipToContent: ['Skip to content', 'Ir al contenido'],
  offline: [
    'You’re offline. Your library still works; search and updates need a connection.',
    'Sin conexión. Tu biblioteca funciona igual; buscar y actualizar necesitan internet.',
  ],

  // Shared
  tv: ['Show', 'Serie'],
  movie: ['Movie', 'Película'],
  seeAll: ['See all', 'Ver todo'],
  cancel: ['Cancel', 'Cancelar'],
  undo: ['Undo', 'Deshacer'],
  more: ['More options', 'Más opciones'],
  scrollBack: ['Scroll back', 'Desplazar hacia atrás'],
  scrollForward: ['Scroll forward', 'Desplazar hacia delante'],
  episodeCode: ['S{s} E{e}', 'T{s} E{e}'],
  episodeRange: ['S{s} E{a}–{b}', 'T{s} E{a}–{b}'],
  seasonN: ['Season {n}', 'Temporada {n}'],
  episodesOne: ['{n} episode', '{n} episodio'],
  episodesMany: ['{n} episodes', '{n} episodios'],
  seasonsOne: ['{n} season', '{n} temporada'],
  seasonsMany: ['{n} seasons', '{n} temporadas'],
  titlesOne: ['{n} title', '{n} título'],
  titlesMany: ['{n} titles', '{n} títulos'],
  hoursMinutes: ['{h} h {m} min', '{h} h {m} min'],
  hoursOnly: ['{h} h', '{h} h'],
  minutesOnly: ['{m} min', '{m} min'],
  today: ['Today', 'Hoy'],
  tomorrow: ['Tomorrow', 'Mañana'],
  yesterday: ['Yesterday', 'Ayer'],
  notFoundTitle: ['This title isn’t in your library', 'Este título no está en tu biblioteca'],
  notFoundBody: ['It may have been removed.', 'Puede que lo hayas eliminado.'],
  backHome: ['Go to Home', 'Ir a Inicio'],

  // Status
  statusPlanned: ['Watchlist', 'Pendiente'],
  statusWatching: ['Watching', 'Viendo'],
  statusUpToDate: ['Up to date', 'Al día'],
  statusFinished: ['Finished', 'Terminada'],
  statusPaused: ['Paused', 'En pausa'],
  statusDropped: ['Dropped', 'Abandonada'],
  statusMovieWatching: ['Halfway', 'A medias'],
  statusMovieFinished: ['Watched', 'Vista'],
  statusChange: ['Status: {status}. Change', 'Estado: {status}. Cambiar'],
  hintPlanned: ['To watch later', 'Para ver más adelante'],
  hintWatching: ['Follow it episode by episode', 'La sigues episodio a episodio'],
  hintFinished: ['Marks everything released as watched', 'Marca como visto todo lo emitido'],
  hintPaused: ['Out of Home until you come back', 'Sale de Inicio hasta que vuelvas'],
  hintDropped: ['Out of Home and the calendar', 'Sale de Inicio y del calendario'],
  hintMovieWatching: ['Started, not finished', 'Empezada, sin terminar'],
  hintMovieFinished: ['Saved with today’s date', 'Se guarda con la fecha de hoy'],

  // Home
  homeContinue: ['Continue watching', 'Seguir viendo'],
  homeSoon: ['Coming up', 'Próximos estrenos'],
  homeStart: ['From your watchlist', 'De tus pendientes'],
  homeNewsClear: ['Dismiss', 'Descartar'],
  newsReleased: ['{title} is out', 'Ya se ha estrenado {title}'],
  newsSeason: ['{title} has a new season listed', '{title} tiene nueva temporada anunciada'],
  emptyTitle: ['Your library is empty', 'Tu biblioteca está vacía'],
  emptyBody: [
    'Search for a show or a movie to start keeping track.',
    'Busca una serie o una película para empezar a llevar la cuenta.',
  ],
  emptyAction: ['Find something to watch', 'Buscar algo que ver'],
  emptyImport: ['Restore a copy', 'Restaurar una copia'],

  homeNow: ['Right now', 'Ahora mismo'],
  slidePrev: ['Previous title', 'Título anterior'],
  slideNext: ['Next title', 'Título siguiente'],
  badgeNew: ['New', 'Nuevo'],
  badgeNewEpisode: ['New episode out', 'Nuevo episodio disponible'],
  badgeOut: ['Out now', 'Ya estrenada'],
  badgeSoon: ['New episode {date}', 'Nuevo episodio {date}'],
  badgeSeason: ['New season {date}', 'Nueva temporada {date}'],
  details: ['Details', 'Ver ficha'],

  // Progress
  markEpisode: ['Mark {code} watched', 'Marcar {code} como visto'],
  markedEpisode: ['{title}: {code} watched', '{title}: {code} visto'],
  markWatched: ['Mark as watched', 'Marcar como vista'],
  markedWatched: ['{title}: watched', '{title}: vista'],
  leftOne: ['{n} episode left', 'Queda {n} episodio'],
  leftMany: ['{n} episodes left', 'Quedan {n} episodios'],
  cardLeft: ['{code}, {n} left', '{code}, quedan {n}'],
  cardLeftOne: ['{code}, last one', '{code}, la última'],
  leftTime: ['{episodes}, {time}', '{episodes}, {time}'],
  allCaughtUp: ['You’ve seen everything released.', 'Has visto todo lo emitido.'],
  returnsOn: ['{code} arrives {date}', '{code} llega {date}'],
  returnsUnknown: ['No date for new episodes', 'Sin fecha para nuevos episodios'],
  finishedOn: ['Finished {date}', 'Terminada {date}'],
  watchedOn: ['Watched {date}', 'Vista {date}'],
  releasesOn: ['Out {date}', 'Se estrena {date}'],

  // Title page
  episodes: ['Episodes', 'Episodios'],
  season: ['Season', 'Temporada'],
  seasonProgress: ['{n} of {total} watched', '{n} de {total} vistos'],
  markSeason: ['Mark season watched', 'Marcar temporada'],
  markedSeason: ['{title}: {season} watched', '{title}: {season} vista'],
  watchedUpToHere: ['Watched up to here', 'Visto hasta aquí'],
  unwatchFromHere: ['Unmark from here', 'Desmarcar desde aquí'],
  unwatched: ['{title}: progress moved back', '{title}: progreso corregido'],
  airsOn: ['Airs {date}', 'Se emite {date}'],
  changeDay: ['Arrives another day for me', 'A mí me sale otro día'],
  officialDay: ['Official date', 'Fecha oficial'],
  dayChanged: ['New dates saved for {title}', 'Días de {title} cambiados'],
  noDate: ['No date yet', 'Aún sin fecha'],
  episodeN: ['Episode {n}', 'Episodio {n}'],
  stateWatched: ['watched', 'visto'],
  stateNext: ['next', 'siguiente'],
  stateUpcoming: ['not released', 'sin estrenar'],
  watchOrder: ['Watch order', 'Orden para verla'],
  watchOrderHint: [
    'Seasons and movies by release date.',
    'Temporadas y películas por fecha de estreno.',
  ],
  movieAdd: ['Add', 'Añadir'],
  about: ['About', 'Información'],
  originalTitle: ['Original title', 'Título original'],
  genres: ['Genres', 'Géneros'],
  whereToWatch: ['Where to watch', 'Dónde ver'],
  released: ['Released', 'Estreno'],
  saga: ['Saga', 'Saga'],
  yourRating: ['Your rating', 'Tu nota'],
  rateStars: ['{n} out of 5 stars', '{n} de 5 estrellas'],
  clearRating: ['Clear', 'Quitar'],
  notes: ['Notes', 'Apuntes'],
  notesPlaceholder: ['Anything you want to remember', 'Lo que quieras recordar'],
  rewatch: ['Watch again from the start', 'Volver a verla desde el principio'],
  rewatchMovie: ['Watched again today', 'La he vuelto a ver hoy'],
  rewatchStarted: ['{title}: starting over', '{title}: empiezas de nuevo'],
  rewatchLogged: ['{title}: watched again', '{title}: vista otra vez'],
  updateInfo: ['Update information', 'Actualizar información'],
  updated: ['Information updated', 'Información actualizada'],
  updateFailed: ['Couldn’t update. {reason}', 'No se ha podido actualizar. {reason}'],
  shareImage: ['Save as image', 'Guardar como imagen'],
  shareFailed: ['Couldn’t create the image.', 'No se ha podido crear la imagen.'],
  openTmdb: ['View on TMDB', 'Ver en TMDB'],
  remove: ['Remove from library', 'Eliminar de la biblioteca'],
  removeTitle: ['Remove “{title}”?', '¿Eliminar «{title}»?'],
  removeBody: [
    'Your progress, rating and notes for this title will be removed too.',
    'También se borrarán tu progreso, tu nota y tus apuntes de este título.',
  ],
  removeConfirm: ['Remove', 'Eliminar'],
  removed: ['{title} removed', 'Has eliminado {title}'],
  statusChanged: ['{title}: {status}', '{title}: {status}'],
  lastEpisodeSeen: ['Last episode watched', 'Último episodio visto'],
  episode: ['Episode', 'Episodio'],

  // Library
  all: ['All', 'Todas'],
  filterSearch: ['Filter by name', 'Filtrar por nombre'],
  sortBy: ['Sort by', 'Ordenar por'],
  sortActivity: ['Recent activity', 'Actividad reciente'],
  sortAdded: ['Date added', 'Añadidas hace poco'],
  sortTitle: ['Title', 'Título'],
  sortRelease: ['Release date', 'Fecha de estreno'],
  sortRating: ['Your rating', 'Tu nota'],
  genre: ['Genre', 'Género'],
  allGenres: ['All genres', 'Todos los géneros'],
  service: ['Service', 'Plataforma'],
  allServices: ['All services', 'Todas las plataformas'],
  noMatches: ['Nothing matches these filters', 'Nada coincide con estos filtros'],
  clearFilters: ['Clear filters', 'Quitar filtros'],
  noShows: ['No shows yet', 'Aún no tienes series'],
  noMoviesYet: ['No movies yet', 'Aún no tienes películas'],

  // Calendar
  calendarPrev: ['Previous month', 'Mes anterior'],
  calendarNext: ['Next month', 'Mes siguiente'],
  calendarEmpty: ['Nothing scheduled from here on', 'No hay nada programado a partir de aquí'],
  calendarEmptyHint: [
    'Dates appear as soon as TMDB publishes them.',
    'Las fechas aparecen en cuanto TMDB las publica.',
  ],
  moreCount: ['{n} more', '{n} más'],
  release: ['Release', 'Estreno'],
  legendNew: ['Out, not watched', 'Disponible'],
  legendSoon: ['Coming', 'Próximo episodio'],
  legendSeen: ['Watched', 'Visto'],
  premiere: ['Season premiere', 'Estreno de temporada'],
  finale: ['Season finale', 'Final de temporada'],

  // Collections
  sagas: ['Sagas', 'Sagas'],
  sagasHint: [
    'Movies that belong together, including the ones you’re missing.',
    'Películas que van juntas, también las que te faltan.',
  ],
  sagasEmpty: [
    'Add a movie that belongs to a saga and it will show up here.',
    'Añade una película que pertenezca a una saga y aparecerá aquí.',
  ],
  sagaProgress: ['{n} of {total} watched', '{n} de {total} vistas'],
  platforms: ['Where to watch', 'Dónde ver'],
  platformsHint: [
    'Your shows and movies together, by service.',
    'Tus series y películas juntas, por plataforma.',
  ],
  platformsEmpty: [
    'Services appear once your titles have been updated from TMDB.',
    'Las plataformas aparecen cuando tus títulos se actualizan desde TMDB.',
  ],
  platformToWatch: ['{n} to watch', '{n} por ver'],
  platformPending: ['To watch', 'Por ver'],
  platformRest: ['Seen or up to date', 'Vistas o al día'],
  addMissing: ['Add the missing ones', 'Añadir las que faltan'],
  addedMany: ['{n} added to your watchlist', '{n} añadidas a pendientes'],

  // Statistics
  statsTime: ['Time watched', 'Tiempo viendo'],
  statsDays: ['That’s {n} full days.', 'Son {n} días enteros.'],
  moviesOne: ['{n} movie', '{n} película'],
  moviesMany: ['{n} movies', '{n} películas'],
  statsTop: ['Where the time went', 'En qué se ha ido el tiempo'],
  statsTopHint: [
    'Counted episode by episode, with each one’s real length.',
    'Contado episodio a episodio, con la duración real de cada uno.',
  ],
  statsGenres: ['Genres by time', 'Géneros por tiempo'],
  statsGenresHint: [
    'A title counts towards each of its genres.',
    'Un título suma en cada uno de sus géneros.',
  ],
  statsWeeks: ['Last 12 weeks', 'Últimas 12 semanas'],
  statsWeeksHint: [
    'Hours per week, from what you mark as you watch.',
    'Horas por semana, según lo que marcas al verlo.',
  ],
  statsWeeksEmpty: [
    'This fills in as you mark episodes and movies from now on.',
    'Se irá llenando con lo que marques a partir de ahora.',
  ],
  statsWeekOf: ['Week of {date}', 'Semana del {date}'],
  statsBacklog: ['Waiting for you', 'Te espera'],
  statsBacklogBody: [
    'already released, in {n} titles you haven’t finished.',
    'ya estrenadas, en {n} títulos sin terminar.',
  ],
  statsMissingOne: [
    '{n} title isn’t counted because TMDB has no length for it yet.',
    '{n} título no se cuenta porque aún no tenemos su duración.',
  ],
  statsMissingMany: [
    '{n} titles aren’t counted because TMDB has no length for them yet.',
    '{n} títulos no se cuentan porque aún no tenemos su duración.',
  ],
  statsEmpty: [
    'Mark something as watched and your numbers will appear here.',
    'Marca algo como visto y aquí aparecerán tus números.',
  ],
  showAll: ['Show more', 'Ver más'],
  showLess: ['Show less', 'Ver menos'],

  // Search
  searchPlaceholder: ['Shows and movies', 'Series y películas'],
  searchLibrary: ['In your library', 'En tu biblioteca'],
  searchResults: ['Add to your library', 'Añadir a tu biblioteca'],
  trending: ['Popular this week', 'Popular esta semana'],
  noResults: ['No results for “{q}”', 'Sin resultados para «{q}»'],
  noResultsHint: [
    'Check the spelling, try the original title, or add it by hand.',
    'Revisa cómo está escrito, prueba el título original o añádelo a mano.',
  ],
  searchNeedsKey: [
    'To search for new titles, add your TMDB key in Settings.',
    'Para buscar títulos nuevos, añade tu clave de TMDB en Ajustes.',
  ],
  openSettings: ['Open Settings', 'Abrir Ajustes'],
  searchOffline: [
    'Searching for new titles needs a connection.',
    'Para buscar títulos nuevos hace falta conexión.',
  ],
  addWatchlist: ['Watchlist', 'Pendiente'],
  addSeen: ['Already seen', 'Ya vista'],
  addWatchlistAria: ['Add {title} to your watchlist', 'Añadir {title} a pendientes'],
  addSeenAria: ['Add {title} as already seen', 'Añadir {title} como ya vista'],
  added: ['{title} added', '{title}: añadida'],
  addFailed: ['Couldn’t add it. {reason}', 'No se ha podido añadir. {reason}'],
  open: ['Open', 'Abrir'],
  manualTitle: ['Add by hand', 'Añadir a mano'],
  manualHint: ['For titles that aren’t on TMDB.', 'Para títulos que no están en TMDB.'],
  manualName: ['Title', 'Título'],
  manualType: ['Type', 'Tipo'],
  manualDate: ['Release date', 'Fecha de estreno'],
  manualPoster: ['Poster URL', 'URL del póster'],
  manualRequired: ['Write a title.', 'Escribe un título.'],
  manualSubmit: ['Add to library', 'Añadir a la biblioteca'],

  // Settings
  appearance: ['Appearance', 'Apariencia'],
  theme: ['Theme', 'Tema'],
  themeSystem: ['Automatic', 'Automático'],
  themeLight: ['Light', 'Claro'],
  themeDark: ['Dark', 'Oscuro'],
  language: ['Language', 'Idioma'],
  languageSystem: ['Automatic', 'Automático'],
  source: ['Show and movie information', 'Información de series y películas'],
  tmdbKey: ['TMDB key', 'Clave de TMDB'],
  tmdbKeyHint: [
    'Free at themoviedb.org, under Settings, API. It stays in this browser.',
    'Es gratis en themoviedb.org, en Ajustes, API. Se queda en este navegador.',
  ],
  tmdbPlaceholder: ['Paste your key', 'Pega tu clave'],
  keyOk: ['Connected', 'Conectada'],
  keyBad: ['TMDB doesn’t accept this key', 'TMDB no acepta esta clave'],
  keyUnknown: ['Saved, but couldn’t be checked', 'Guardada, pero no se ha podido comprobar'],
  keyChecking: ['Checking…', 'Comprobando…'],
  change: ['Change', 'Cambiar'],
  save: ['Save', 'Guardar'],
  region: ['Country', 'País'],
  regionAuto: ['Automatic', 'Automático'],
  regionHint: ['Decides which streaming services you see.', 'Decide qué plataformas ves.'],
  updateLibrary: ['Update library', 'Actualizar biblioteca'],
  updateLibraryHint: ['Happens on its own twice a day.', 'Se hace sola dos veces al día.'],
  updateLibraryLast: ['Last time: {when}.', 'Última vez: {when}.'],
  updateNow: ['Update', 'Actualizar'],
  updating: ['Updating…', 'Actualizando…'],
  updateDone: ['{n} titles updated', '{n} títulos actualizados'],
  updatePartial: ['{n} of {total} titles updated', '{n} de {total} títulos actualizados'],
  yourData: ['Your data', 'Tus datos'],
  yourDataHint: [
    'Your library lives only in this browser. Save a copy now and then.',
    'Tu biblioteca vive solo en este navegador. Guarda una copia de vez en cuando.',
  ],
  exportCopy: ['Save a copy', 'Guardar una copia'],
  exportHint: [
    '{n} titles, with progress, ratings and notes.',
    '{n} títulos, con progreso, notas y apuntes.',
  ],
  exportAction: ['Download', 'Descargar'],
  importCopy: ['Restore a copy', 'Restaurar una copia'],
  importHint: ['From a file saved by BackLogd.', 'Desde un archivo guardado por BackLogd.'],
  importAction: ['Choose file', 'Elegir archivo'],
  importTitle: ['Restore this copy?', '¿Restaurar esta copia?'],
  importSummary: [
    'Saved {date}, with {n} titles. You have {current} now.',
    'Guardada {date}, con {n} títulos. Ahora tienes {current}.',
  ],
  importMerge: ['Add what’s missing', 'Añadir lo que falte'],
  importReplace: ['Replace everything', 'Reemplazar todo'],
  imported: [
    'Copy restored: {n} titles in your library',
    'Copia restaurada: {n} títulos en tu biblioteca',
  ],
  importInvalid: [
    'This file isn’t a valid BackLogd copy.',
    'Este archivo no es una copia válida de BackLogd.',
  ],
  duplicates: ['Duplicates', 'Duplicados'],
  duplicatesHint: [
    'These look like the same title. Merging keeps the furthest progress.',
    'Parecen el mismo título. Al combinarlos se conserva el progreso más avanzado.',
  ],
  merge: ['Merge', 'Combinar'],
  merged: ['Merged', 'Combinados'],
  eraseAll: ['Erase library', 'Borrar biblioteca'],
  eraseHint: [
    'Removes every title from this browser.',
    'Quita todos los títulos de este navegador.',
  ],
  eraseAction: ['Erase', 'Borrar'],
  eraseTitle: ['Erase the whole library?', '¿Borrar toda la biblioteca?'],
  eraseBody: [
    'Your {n} titles will be removed, with their progress and notes. Save a copy first.',
    'Se borrarán tus {n} títulos con su progreso y sus apuntes. Guarda antes una copia.',
  ],
  erased: ['Library erased', 'Biblioteca borrada'],
  credits: [
    'This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability by JustWatch.',
    'Este producto usa la API de TMDB, pero no está avalado ni certificado por TMDB. Disponibilidad en plataformas por JustWatch.',
  ],
} satisfies Record<string, [en: string, es: string]>;

export type Lang = 'en' | 'es';

export function resolveLocale(locale: LocaleId | undefined): Lang {
  if (locale === 'en' || locale === 'es') return locale;
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('es')) {
    return 'es';
  }
  return 'en';
}

export type MessageVars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: MessageVars) => string;

export function t(lang: Lang, key: MessageKey, vars?: MessageVars): string {
  let out: string = MESSAGES[key][lang === 'es' ? 1 : 0];
  for (const [name, value] of Object.entries(vars ?? {})) {
    out = out.replaceAll(`{${name}}`, String(value));
  }
  return out;
}
