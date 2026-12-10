import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SettingsProvider } from './context/SettingsContext';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { TitlePage } from './pages/TitlePage';
import { SearchPage } from './pages/SearchPage';
import { CalendarPage } from './pages/CalendarPage';
import { StatsPage } from './pages/StatsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { SagaPage } from './pages/SagaPage';
import { PlatformPage } from './pages/PlatformPage';
import { SettingsPage } from './pages/SettingsPage';
import { routerBasename } from './utils/base';

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Layout />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'tv', element: <LibraryPage key="tv" mediaType="tv" /> },
        { path: 'movies', element: <LibraryPage key="movie" mediaType="movie" /> },
        { path: 'title/:id', element: <TitlePage /> },
        { path: 'calendar', element: <CalendarPage /> },
        { path: 'collections', element: <CollectionsPage /> },
        { path: 'collections/saga/:id', element: <SagaPage /> },
        { path: 'collections/platform/:name', element: <PlatformPage /> },
        { path: 'search', element: <SearchPage /> },
        { path: 'stats', element: <StatsPage /> },
        { path: 'settings', element: <SettingsPage /> },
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
