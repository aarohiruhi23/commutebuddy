import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { bus56Stops } from '../data/demoData';
import ReportModalSheet from './ReportModalSheet';

describe('ReportModalSheet', () => {
  it('validates against links/phone numbers and submits valid community report', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <ReportModalSheet
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        busNumber="Bus 56"
        stops={bus56Stops}
        defaultStopId="stop_1"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /bus is overcrowded/i }));
    fireEvent.click(screen.getByRole('button', { name: /very crowded/i }));

    // Block unsafe URL in note
    fireEvent.change(screen.getByLabelText(/short note/i), {
      target: { value: 'Check https://spam.example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit community report/i }));
    expect(await screen.findByText(/links and website urls are not allowed/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    // Submit clean note
    fireEvent.change(screen.getByLabelText(/short note/i), {
      target: { value: 'Standing room only at Salkia stop.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /submit community report/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          busNumber: 'Bus 56',
          reportType: 'overcrowded',
          crowdLevel: 'very_crowded',
          note: 'Standing room only at Salkia stop.',
        })
      );
    });
    expect(onClose).toHaveBeenCalled();
  });
});
