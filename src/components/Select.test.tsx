import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from './Select';

function Harness({ initial = 'planned' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <div>
      <Select
        ariaLabel="Status"
        value={value}
        onChange={setValue}
        options={[
          { value: 'planned', label: 'Planned' },
          { value: 'active', label: 'In progress' },
          { value: 'completed', label: 'Completed' },
        ]}
      />
      <span data-testid="current">{value}</span>
    </div>
  );
}

describe('Select keyboard', () => {
  it('opens with ArrowDown and commits the highlighted option with Enter', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const trigger = screen.getByRole('button', { name: 'Status' });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByTestId('current')).toHaveTextContent('active');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('jumps to the last option with End', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    screen.getByRole('button', { name: 'Status' }).focus();
    await user.keyboard('{ArrowDown}{End}{Enter}');
    expect(screen.getByTestId('current')).toHaveTextContent('completed');
  });
});
