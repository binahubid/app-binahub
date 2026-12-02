import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReferralField } from './referral-field';

const mocks = vi.hoisted(() => ({ getReferral: vi.fn(), applyReferral: vi.fn() }));
vi.mock('@/lib/referral-client', () => ({
  ...mocks,
  referralBookingHref: () => '/api/referrals/book',
}));

const context = { code: 'BH-0123456789', method: 'link', expiresAt: '2027-01-01T00:00:00Z' };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getReferral.mockResolvedValue({ data: { context: null, bookingAvailable: false } });
});
afterEach(cleanup);

describe('Referral input', () => {
  it('shows the optional field immediately and checks a typed code when leaving it', async () => {
    mocks.applyReferral.mockResolvedValue({ data: { context: { ...context, method: 'manual' }, bookingAvailable: false } });
    render(<ReferralField onConsent={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Kode referral (opsional)' });
    expect(input).toBeVisible();
    expect(input).not.toBeRequired();
    fireEvent.change(input, { target: { value: context.code.toLowerCase() } });
    fireEvent.blur(input);
    expect(mocks.applyReferral).toHaveBeenCalledOnce();
    expect(mocks.applyReferral).toHaveBeenCalledWith(context.code, 'manual');
    expect(await screen.findByRole('status')).toHaveTextContent('Referral tercatat');
    expect(input).toHaveValue(context.code);
    expect(input).toHaveAttribute('readonly');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows the captured link code as read-only and uses the English optional label', async () => {
    mocks.getReferral.mockResolvedValue({ data: { context, bookingAvailable: true } });
    const onConsent = vi.fn();
    render(<ReferralField locale="en" onConsent={onConsent} booking />);
    const input = screen.getByRole('textbox', { name: 'Referral code (optional)' });
    await waitFor(() => expect(input).toHaveAttribute('readonly'));
    expect(input).toHaveValue(context.code);
    expect(screen.getByRole('link', { name: 'Schedule a consultation' })).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(onConsent).toHaveBeenCalledWith(context.code);
    expect(mocks.applyReferral).not.toHaveBeenCalled();
  });
});
