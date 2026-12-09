import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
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
});
