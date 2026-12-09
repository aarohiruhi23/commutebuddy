import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import LoginPage from './LoginPage';

function renderLogin() {
  return render(
    <AppProvider>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AppProvider>
  );
}

describe('LoginPage', () => {
  it('shows validation errors for invalid email and short password', async () => {
    renderLogin();

    fireEvent.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText(/please enter your email address/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter your password/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'invalid-email' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByText(/enter a valid email format/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 6 characters/i)).toBeInTheDocument();
  });

  it('allows valid demo login without errors', async () => {
    renderLogin();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'aarohi@commutebuddy.app' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
      expect(screen.queryByText(/enter a valid email format/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/at least 6 characters/i)).not.toBeInTheDocument();
    });
  });

  it('supports Email OTP flow with countdown and Google sign-in when Supabase is configured', async () => {
    vi.resetModules();
    const signInWithOtpMock = vi.fn().mockResolvedValue({ error: null });
    const verifyOtpMock = vi.fn().mockResolvedValue({
      data: {
        session: { user: { id: 'u1', email: 'aarohi@example.com' } },
        user: { id: 'u1', email: 'aarohi@example.com' },
      },
      error: null,
    });
    const signInWithOAuthMock = vi.fn().mockResolvedValue({ data: { url: null }, error: null });

    vi.doMock('../lib/supabaseClient', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: {
          getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
          onAuthStateChange: vi.fn().mockReturnValue({
            data: { subscription: { unsubscribe: vi.fn() } },
          }),
          signInWithOtp: signInWithOtpMock,
          verifyOtp: verifyOtpMock,
          signInWithOAuth: signInWithOAuthMock,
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
    const { default: MockedLoginPage } = await import('./LoginPage');

    render(
      <MockedAppProvider>
        <MemoryRouter>
          <MockedLoginPage />
        </MemoryRouter>
      </MockedAppProvider>
    );

    // Switch to Email OTP tab
    fireEvent.click(screen.getByRole('tab', { name: /email otp/i }));

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'aarohi@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send 6-digit code/i }));

    await waitFor(() => {
      expect(signInWithOtpMock).toHaveBeenCalledWith({
        email: 'aarohi@example.com',
        options: expect.objectContaining({
          shouldCreateUser: true,
        }),
      });
    });

    expect(screen.getByRole('button', { name: /resend code in \d+s/i })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/6-digit verification code/i), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /verify & sign in/i }));

    await waitFor(() => {
      expect(verifyOtpMock).toHaveBeenCalledWith({
        email: 'aarohi@example.com',
        token: '123456',
        type: 'email',
      });
    });

    // Trigger Google OAuth
    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    await waitFor(() => {
      expect(signInWithOAuthMock).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: 'google',
        })
      );
    });

    vi.doUnmock('../lib/supabaseClient');
    vi.resetModules();
  });
});
