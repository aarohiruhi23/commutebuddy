import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BusStatusBadge from './BusStatusBadge';

describe('BusStatusBadge', () => {
  it('renders Live, Delayed signal, Tracking unavailable, and Not operating states distinctly', () => {
    const { rerender } = render(<BusStatusBadge status="Live" />);
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('Live').parentElement).toHaveClass('cb-status-live');

    rerender(<BusStatusBadge status="Delayed signal" />);
    expect(screen.getByText('Delayed signal')).toBeInTheDocument();
    expect(screen.getByText('Delayed signal').parentElement).toHaveClass('cb-status-delayed');

    rerender(<BusStatusBadge status="Tracking unavailable" />);
    expect(screen.getByText('Tracking unavailable')).toBeInTheDocument();
    expect(screen.getByText('Tracking unavailable').parentElement).toHaveClass(
      'cb-status-unavailable'
    );

    rerender(<BusStatusBadge status="Not operating" />);
    expect(screen.getByText('Not operating')).toBeInTheDocument();
    expect(screen.getByText('Not operating').parentElement).toHaveClass('cb-status-not-operating');
  });
});
