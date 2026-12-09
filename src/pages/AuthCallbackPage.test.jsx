import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import AuthCallbackPage from './AuthCallbackPage';

describe('AuthCallbackPage', () => {
  it('renders clear guidance when Supabase is not configured in Demo mode', async () => {
    render(
      <AppProvider>
        <MemoryRouter initialEntries={['/auth/callback']}>
          <AuthCallbackPage />
        </MemoryRouter>
      </AppProvider>
    );

    expect(
      await screen.findByText(/authentication could not be completed/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/authentication callbacks require a configured supabase project/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to log in/i })).toHaveAttribute('href', '/login');
  });
});
