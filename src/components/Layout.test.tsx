import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { SettingsProvider } from '../context/SettingsContext';
import { db } from '../db/database';

const originalMatchMedia = window.matchMedia;

function renderLayout() {
  return render(
    <SettingsProvider>
      <MemoryRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<p>Home body</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </SettingsProvider>,
  );
}

describe('Layout accessibility', () => {
  beforeEach(async () => {
    await db.items.clear();
    await db.settings.clear();
    window.matchMedia = ((query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it('exposes a skip link that focuses main content', async () => {
    const user = userEvent.setup();
    renderLayout();

    const skip = await screen.findByRole('link', { name: 'Skip to content' });
    await user.click(skip);
    expect(document.getElementById('main-content')).toHaveFocus();
  });

  it('marks the off-canvas nav inert on narrow viewports when closed', async () => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width: 860px'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    renderLayout();
    await waitFor(() => {
      expect(document.getElementById('primary-nav')).toHaveAttribute('inert');
    });
  });
});
