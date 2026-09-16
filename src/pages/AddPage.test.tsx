import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AddPage } from './AddPage';
import { SettingsProvider } from '../context/SettingsContext';
import { db } from '../db/database';

function renderAdd() {
  return render(
    <SettingsProvider>
      <MemoryRouter initialEntries={['/add?type=movie']}>
        <AddPage />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

describe('AddPage manual add flow', () => {
  beforeEach(async () => {
    await db.items.clear();
    await db.settings.clear();
  });

  it('adds a custom movie and persists it to the database', async () => {
    const user = userEvent.setup();
    renderAdd();

    const titleInput = await screen.findByLabelText('Title *');
    await user.type(titleInput, 'My Custom Movie');
    await user.click(screen.getByRole('button', { name: /add to library/i }));

    await waitFor(async () => {
      expect(await db.items.count()).toBe(1);
    });

    const stored = await db.items.toArray();
    expect(stored[0].metadata.title).toBe('My Custom Movie');
    expect(stored[0].provider).toBe('manual');
    expect(stored[0].mediaType).toBe('movie');
    expect(await screen.findByText(/Added custom entry/i)).toBeInTheDocument();
  });

  it('switches media type tiles without losing the manual form', async () => {
    const user = userEvent.setup();
    renderAdd();

    await user.click(await screen.findByRole('button', { name: 'TV Shows' }));
    expect(screen.getByRole('heading', { name: /Add a custom show/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Games' }));
    expect(screen.getByRole('heading', { name: /Add a custom game/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Title *')).toBeInTheDocument();
  });

  it('offers a single All search tile across TV, movies, and games', async () => {
    renderAdd();
    expect(await screen.findByRole('button', { name: 'All' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'TV Shows' })).toBeInTheDocument();
  });
});
