import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import App from '@/App';

describe('TonJam App Full Mount & Render Health', () => {
  it('mounts <App /> cleanly, resolves loading screen, and renders HomePage with BottomNavigation without crashing', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { container } = render(<App />);

    // Should resolve past LoadingScreen and render Jam Up!
    await waitFor(
      () => {
        expect(screen.getByText('Jam Up!')).toBeInTheDocument();
      },
      { timeout: 6000 }
    );

    // Bottom navigation should be mounted and visible
    expect(screen.getByRole('navigation', { name: 'Bottom Navigation' })).toBeInTheDocument();

    // No DiagnosticProviderBoundary failures or ErrorBoundary fallback
    expect(container.querySelector('[data-failed-provider]')).toBeNull();
    expect(screen.queryByText(/Application Interruption/i)).toBeNull();
    expect(screen.queryByText(/TonJam Runtime Mount Error/i)).toBeNull();

    consoleErrorSpy.mockRestore();
  });
});
