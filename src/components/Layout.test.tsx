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
            <Route path="movies" element={<p>Movies body</p>} />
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
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    localStorage.clear();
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
    expect(screen.queryByRole('button', { name: 'Collapse sidebar' })).not.toBeInTheDocument();
  });

  it('collapses to an icon rail and remembers the preference', async () => {
    const user = userEvent.setup();
    renderLayout();

    const toggle = await screen.findByRole('button', { name: 'Collapse sidebar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('active');

    await user.click(toggle);

    const expand = screen.getByRole('button', { name: 'Expand sidebar' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('.app-shell')).toHaveClass('sidebar-collapsed');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-label', 'Home');
    expect(localStorage.getItem('backlogd-sidebar-collapsed')).toBe('1');
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Light' })).toBeInTheDocument();

    await user.click(expand);
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(localStorage.getItem('backlogd-sidebar-collapsed')).toBe('0');
  });

  it('toggles the rail from the keyboard', async () => {
    const user = userEvent.setup();
    renderLayout();

    const toggle = await screen.findByRole('button', { name: 'Collapse sidebar' });
    toggle.focus();
    expect(toggle).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('keeps the active route when the rail is collapsed', async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(await screen.findByRole('link', { name: 'Movies' }));
    expect(screen.getByText('Movies body')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Movies' })).toHaveClass('active');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('link', { name: 'Movies' })).toHaveClass('active');
    expect(document.querySelector('.app-shell')).toHaveClass('sidebar-collapsed');
  });

  it('restores a saved collapsed rail', async () => {
    localStorage.setItem('backlogd-sidebar-collapsed', '1');
    renderLayout();
    expect(await screen.findByRole('button', { name: 'Expand sidebar' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(document.querySelector('.app-shell')).toHaveClass('sidebar-collapsed');
  });
});
