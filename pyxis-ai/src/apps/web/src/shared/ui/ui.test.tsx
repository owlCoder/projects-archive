import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { ErrorNotice } from './ErrorNotice';
import { Capacity } from './Capacity';
import { ActionForm } from './ActionForm';

describe('Observable UI behavior', () => {
  it('distinguishes unavailable capacity from zero', () => {
    render(
      <Capacity
        data={{
          totalRackU: null,
          blockedU: null,
          occupiedU: null,
          reservedU: null,
          availableU: null,
          rackCount: null,
          asOfUtc: '2026-10-13T10:00:00Z',
          dataCompleteness: 'NotAvailable',
        }}
      />,
    );
    expect(screen.getByText(/Kapacitet nije dostupan/)).toBeVisible();
    expect(screen.queryByText('0')).toBeNull();
  });
  it('does not submit invalid U values', async () => {
    const submit = vi.fn();
    render(
      <ActionForm
        title="Reservation"
        submit="Save"
        fields={[{ name: 'startU', label: 'U', type: 'number', min: 1, max: 42, step: '1' }]}
        onSubmit={submit}
      />,
    );
    await userEvent.type(screen.getByLabelText('U'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/dozvoljenom opsegu/);
  });
  it('shows stable conflict codes with refresh guidance', () => {
    render(
      <ErrorNotice error={new ApiError(409, 'RESERVATION_CONFLICT', 'Position unavailable')} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('RESERVATION_CONFLICT');
    expect(screen.getByRole('alert')).toHaveTextContent('Osvežite');
  });
  it('preserves the form and displays a server validation failure', async () => {
    render(
      <ActionForm
        title="Zone"
        submit="Save zone"
        fields={[{ name: 'name', label: 'Name' }]}
        onSubmit={async () => {
          throw new ApiError(422, 'ZONE_ENVIRONMENT_INVALID', 'Humidity range reversed');
        }}
      />,
    );
    await userEvent.type(screen.getByLabelText('Name'), 'IT');
    await userEvent.click(screen.getByRole('button', { name: 'Save zone' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('ZONE_ENVIRONMENT_INVALID');
    expect(screen.getByLabelText('Name')).toHaveValue('IT');
  });
  it('disables a read-only users write controls', () => {
    render(
      <ActionForm
        title="Read only"
        submit="Save"
        disabled
        fields={[{ name: 'name', label: 'Name' }]}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByLabelText('Name')).toBeDisabled();
  });
});
