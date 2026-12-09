import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

describe('ForgotPasswordPage', () => {
  it('sends password reset email, starts 60s resend countdown, and verifies recovery OTP', async () => {
    vi.resetModules();
    const resetPasswordForEmailMock = vi.fn().mockResolvedValue({ error: null });
    const verifyOtpMock = vi.fn().mockResolvedValue({
      data: {
        session: { user: { id: 'u1', email: 'aarohi@example.com' } },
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
          resetPasswordForEmail: resetPasswordForEmailMock,
          verifyOtp: verifyOtpMock,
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
    const { default: MockedForgotPasswordPage } = await import('./ForgotPasswordPage');

    render(
      <MockedAppProvider>
        <MemoryRouter>
          <MockedForgotPasswordPage />
        </MemoryRouter>
      </MockedAppProvider>
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'aarohi@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(resetPasswordForEmailMock).toHaveBeenCalledWith('aarohi@example.com', {
        redirectTo: expect.stringMatching(/\/auth\/callback\?next=%2Freset-password&type=recovery/),
      });
    });

    expect(screen.getByRole('button', { name: /resend reset email in \d+s/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/6-digit recovery code/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /verify recovery code/i }));

    await waitFor(() => {
      expect(verifyOtpMock).toHaveBeenCalledWith({
        email: 'aarohi@example.com',
        token: '654321',
        type: 'recovery',
      });
    });

    vi.doUnmock('../lib/supabaseClient');
    vi.resetModules();
  });
});
