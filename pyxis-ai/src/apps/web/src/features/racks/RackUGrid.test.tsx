import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Capacity } from '../../shared/ui/Capacity';
import { RackUGrid } from './RackUGrid';

describe('Rack U layout', () => {
  it('shows blocked capacity and a textual inactive U state', () => {
    render(
      <>
        <Capacity
          data={{
            totalRackU: 42,
            occupiedU: 0,
            reservedU: 0,
            availableU: 0,
            blockedU: 42,
            rackCount: 1,
            asOfUtc: '2026-10-13T10:00:00Z',
            dataCompleteness: 'Complete',
          }}
        />
        <RackUGrid
          rows={[
            { u: 1, state: 'Blocked', referenceId: null, label: 'Infrastructure is inactive' },
          ]}
        />
      </>,
    );
    expect(screen.getByText('Blokirano U')).toBeVisible();
    expect(screen.getByText(/Blokirano ·/)).toBeVisible();
  });
  it('renders U1 at the bottom and textual states', () => {
    render(
      <RackUGrid
        rows={[
          { u: 2, state: 'Occupied', referenceId: 'x', label: 'Asset' },
          { u: 1, state: 'Free', referenceId: null, label: 'Available' },
        ]}
      />,
    );
    const rows = screen.getAllByRole('row');
    expect(rows.at(-1)).toHaveTextContent('U1');
    expect(screen.getByText(/Zauzeto/)).toBeVisible();
    expect(screen.getByText(/Slobodno/)).toBeVisible();
  });
});
