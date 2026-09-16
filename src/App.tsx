import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SettingsProvider } from './context/SettingsContext';
import { Dashboard } from './pages/Dashboard';
import { LibraryPage } from './pages/LibraryPage';
import { AddPage } from './pages/AddPage';
import { UpcomingPage } from './pages/UpcomingPage';
import { StatsPage } from './pages/StatsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { SettingsPage } from './pages/SettingsPage';
import { GlancePage } from './pages/GlancePage';
import { routerBasename } from './utils/base';

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <Layout />,
      children: [
        { index: true, element: <Dashboard /> },
        { path: 'tv', element: <LibraryPage mediaType="tv" /> },
        { path: 'movies', element: <LibraryPage mediaType="movie" /> },
        { path: 'games', element: <LibraryPage mediaType="game" /> },
        { path: 'upcoming', element: <UpcomingPage /> },
        { path: 'glance', element: <GlancePage /> },
        { path: 'collections', element: <CollectionsPage /> },
        { path: 'add', element: <AddPage /> },
        { path: 'stats', element: <StatsPage /> },
        { path: 'settings', element: <SettingsPage /> },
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
