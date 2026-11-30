import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SpinTurnstile } from './spin-turnstile';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('binds a widget to the current draft and clears expired tokens', async () => {
  const draftId = '11111111-1111-4111-8111-111111111111';
  const config = { siteKey: 'test-widget-key', action: 'spin_submit' };
  const api = { render: vi.fn().mockReturnValue('widget-id'), remove: vi.fn() };
  vi.stubGlobal('turnstile', api);
  const onToken = vi.fn();
  const { unmount } = render(<SpinTurnstile config={config} draftId={draftId} onToken={onToken} />);
  await waitFor(() => expect(api.render).toHaveBeenCalledOnce());
  const [, options] = api.render.mock.calls[0];
  expect(options).toMatchObject({
    sitekey: config.siteKey,
    action: config.action,
    cData: draftId,
    appearance: 'interaction-only',
    size: 'compact',
    'response-field': false,
  });
  act(() => options.callback('test-proof'));
  expect(onToken).toHaveBeenLastCalledWith('test-proof');
  expect(screen.getByRole('status')).toHaveTextContent('Verifikasi keamanan selesai');
  act(() => options['expired-callback']());
  expect(onToken).toHaveBeenLastCalledWith('');
  expect(screen.getByRole('status')).toHaveTextContent('Memeriksa keamanan');
  unmount();
  expect(api.remove).toHaveBeenCalledWith('widget-id');
});
