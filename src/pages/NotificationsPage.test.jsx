import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import NotificationsPage from './NotificationsPage';

describe('NotificationsPage', () => {
  it('renders notifications, marks unread items as read, and supports clearing all in demo mode', () => {
    render(
      <AppProvider>
        <MemoryRouter>
          <NotificationsPage />
        </MemoryRouter>
      </AppProvider>
    );

    expect(screen.getByText(/2 unread bus alerts/i)).toBeInTheDocument();
    expect(screen.getByText(/your bus 56 is approaching!/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /mark all read/i }));
    expect(screen.getByText(/you are all caught up on commute alerts/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /clear all/i }));
    expect(screen.getByText(/no notifications right now/i)).toBeInTheDocument();
  });
});
