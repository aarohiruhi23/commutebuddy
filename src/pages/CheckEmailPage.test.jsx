import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import CheckEmailPage from './CheckEmailPage';

describe('CheckEmailPage', () => {
  it('renders resend flow with 60s countdown after resending', async () => {
    render(
      <AppProvider>
        <MemoryRouter
          initialEntries={[{ pathname: '/check-email', state: { email: 'aarohi@example.com' } }]}
        >
          <CheckEmailPage />
        </MemoryRouter>
      </AppProvider>
    );

    const resendBtn = screen.getByRole('button', { name: /resend confirmation email/i });
    fireEvent.click(resendBtn);

    await waitFor(() => {
      expect(screen.getByText(/verification email and 6-digit code resent/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /resend email in \d+s/i })).toBeDisabled();
  });

  it('supports verifying a 6-digit email OTP when Supabase mode is active', async () => {
    vi.resetModules();
    const verifyOtpMock = vi.fn().mockResolvedValue({
      data: {
        session: { user: { id: 'u1', email: 'aarohi@example.com', email_confirmed_at: 'now' } },
        user: { id: 'u1', email: 'aarohi@example.com' },
      },
      error: null,
    });

    vi.doMock('../lib/supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: {
          getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
          onAuthStateChange: vi.fn().mockReturnValue({
            data: { subscription: { unsubscribe: vi.fn() } },
          }),
          verifyOtp: verifyOtpMock,
          resend: vi.fn().mockResolvedValue({ error: null }),
        },
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [] }),
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
        channel: vi.fn().mockReturnValue({
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn().mockReturnThis(),
        }),
        removeChannel: vi.fn(),
      },
    }));

    const { AppProvider: MockedAppProvider } = await import('../context/AppContext');
    const { default: MockedCheckEmailPage } = await import('./CheckEmailPage');

    render(
      <MockedAppProvider>
        <MemoryRouter
          initialEntries={[{ pathname: '/check-email', state: { email: 'aarohi@example.com' } }]}
        >
          <MockedCheckEmailPage />
        </MemoryRouter>
      </MockedAppProvider>
    );

    const codeInput = await screen.findByLabelText(/6-digit verification code/i);
    fireEvent.change(codeInput, { target: { value: '482910' } });
    fireEvent.click(screen.getByRole('button', { name: /verify email code/i }));

    await waitFor(() => {
      expect(verifyOtpMock).toHaveBeenCalledWith({
        email: 'aarohi@example.com',
        token: '482910',
        type: 'signup',
      });
    });

    vi.doUnmock('../lib/supabaseClient');
    vi.resetModules();
  });
});
