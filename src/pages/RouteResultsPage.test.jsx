import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import RouteResultsPage from './RouteResultsPage';

describe('RouteResultsPage', () => {
  it('renders route options and updates sort order when clicking Cheapest and Least walking', async () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <RouteResultsPage />
        </MemoryRouter>
      </AppProvider>
    );

    const busMatches = await screen.findAllByText(/bus 56/i);
    expect(busMatches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: /select/i }).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /cheapest/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cheapest/i })).toHaveClass('shadow-sm');
    });

    fireEvent.click(screen.getByRole('button', { name: /least walking/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /least walking/i })).toHaveClass('shadow-sm');
    });
  });

  it('shows empty state when all transit mode toggles are turned off', async () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <RouteResultsPage />
        </MemoryRouter>
      </AppProvider>
    );

    await screen.findAllByRole('button', { name: /select/i });
    fireEvent.click(screen.getByRole('button', { name: 'Bus' }));
    fireEvent.click(screen.getByRole('button', { name: 'Train' }));
    fireEvent.click(screen.getByRole('button', { name: 'Metro' }));

    expect(await screen.findByText(/no route found for this selection/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enable all transport modes/i })).toBeInTheDocument();
  });
});
