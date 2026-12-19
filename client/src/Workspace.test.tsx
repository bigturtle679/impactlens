// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Upload, Workspace } from './Workspace';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount(upload = false) {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        {upload ? <Upload /> : <Workspace />}
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
it('shows an honest loading state and empty history', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ data: [], meta: { total: 0, expiresAt: new Date() } }),
  );
  mount();
  expect(screen.getByRole('status').textContent).toContain('Loading');
  expect(await screen.findByText('No analyses yet')).toBeTruthy();
});
it('reports an outage and provides retry', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ error: { message: 'Unavailable' } }, { status: 503 }),
  );
  mount();
  expect((await screen.findByRole('alert')).textContent).toContain('Unavailable');
  expect(screen.getByText('Retry')).toBeTruthy();
});
it('rejects a non-ZIP before submitting', () => {
  mount(true);
  fireEvent.change(screen.getByLabelText('Repository ZIP'), {
    target: { files: [new File(['data'], 'data.txt')] },
  });
  expect(screen.getByRole('alert').textContent).toContain('ZIP');
});
it('suggests an editable name and enables upload', () => {
  mount(true);
  fireEvent.change(screen.getByLabelText('Repository ZIP'), {
    target: { files: [new File(['data'], 'my-app.zip')] },
  });
  expect(screen.getByDisplayValue('my-app')).toBeTruthy();
  expect(screen.getByText('Analyse repository').hasAttribute('disabled')).toBe(false);
});
