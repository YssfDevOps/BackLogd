import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SettingsProvider } from './context/SettingsContext';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { CalendarPage } from './pages/CalendarPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { routerBasename } from './utils/base';

/** Loaded the first time it is opened; the router waits for it, so nothing flashes. */
const later =
  <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] });

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Layout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'tv', element: <LibraryPage key="tv" mediaType="tv" /> },
        { path: 'movies', element: <LibraryPage key="movie" mediaType="movie" /> },
        { path: 'title/:id', lazy: later(() => import('./pages/TitlePage'), 'TitlePage') },
        { path: 'calendar', element: <CalendarPage /> },
        { path: 'collections', element: <CollectionsPage /> },
        {
          path: 'collections/saga/:id',
          lazy: later(() => import('./pages/SagaPage'), 'SagaPage'),
        },
        {
          path: 'collections/platform/:name',
          lazy: later(() => import('./pages/PlatformPage'), 'PlatformPage'),
        },
        { path: 'search', lazy: later(() => import('./pages/SearchPage'), 'SearchPage') },
        { path: 'stats', lazy: later(() => import('./pages/StatsPage'), 'StatsPage') },
        { path: 'settings', lazy: later(() => import('./pages/SettingsPage'), 'SettingsPage') },
        // Addresses from earlier versions (bookmarks, installed-app shortcuts).
        { path: 'upcoming', element: <Navigate to="/calendar" replace /> },
        { path: 'add', element: <Navigate to="/search" replace /> },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename: routerBasename(import.meta.env.BASE_URL) },
);

export function App() {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <RouterProvider router={router} />
      </SettingsProvider>
    </ErrorBoundary>
  );
}
