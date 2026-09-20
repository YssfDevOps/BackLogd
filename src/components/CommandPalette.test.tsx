import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CommandPalette } from './CommandPalette';
import { SettingsProvider } from '../context/SettingsContext';
import { db } from '../db/database';

function renderPalette() {
  return render(
    <SettingsProvider>
      <MemoryRouter>
        <CommandPalette />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

describe('CommandPalette', () => {
  beforeEach(async () => {
    await db.items.clear();
    await db.settings.clear();
    document.body.classList.remove('modal-open');
  });

  it('opens with Ctrl+K, traps page scroll, and uses a dialog', async () => {
    renderPalette();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    const dialog = await screen.findByRole('dialog', { name: 'Command palette' });
    expect(dialog).toBeInTheDocument();
    expect(document.body).toHaveClass('modal-open');
    expect(screen.getByRole('option', { name: /Go to Home/i })).toHaveAttribute('type', 'button');
  });
});
