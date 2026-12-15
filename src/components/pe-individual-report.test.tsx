import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PEIndividualReport } from './pe-individual-report';
import { individualReportFixture as fixture } from './pe-individual-report.fixture';

describe('individual diagnostic report redesign', () => {
  it('shows the score precision, source priority order, follow-up date, and live catalog targets', () => {
    render(<PEIndividualReport report={fixture} retentionUntil="2027-01-14T02:00:00Z" />);
    const profile = within(screen.getByRole('region', { name: 'Profil hasil diagnosis' }));
    for (const value of ['62,5', '61,5', '25,0', '0,0', 'Selisih 50,0 poin']) {
      expect(profile.getByText(value)).toBeInTheDocument();
    }
    const analyses = within(screen.getByRole('region', { name: 'Analisis temuan' }));
    expect(analyses.getAllByRole('heading', { level: 3 }).map(heading => heading.textContent))
      .toEqual(['Pressure Management', 'Adaptability', 'Self-Development']);
    const plan = within(screen.getByRole('region', { name: 'Prioritas dan rencana tindakan' }));
    expect(plan.getByText(/14 Januari 2027/)).toBeInTheDocument();
    expect(screen.getByText(/Hasil tersimpan sampai 14 Januari 2027/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Lihat program Emotional Intelligence/ });
    expect(link).toHaveAttribute('href', 'https://binahub.id/id/pricing/?solution=SS-01');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('renders sparse evidence as missing and omits unavailable optional data', () => {
    const report = structuredClone(fixture);
    report.areas = [report.areas[0]];
    report.areas[0].selfReport = { ...report.areas[0].selfReport, score: null, status: 'insufficient', validCount: 1, naCount: 2, missingCount: 1 };
    report.priorities = [];
    report.summary = undefined;
    report.metadata = undefined;
    report.goal = '';
    report.solutions = { status: 'unavailable', items: [] };
    render(<PEIndividualReport report={report} retentionUntil="2027-01-14T02:00:00Z" />);
    expect(screen.getAllByText('Bukti belum cukup')).toHaveLength(2);
    expect(screen.queryByText('0,0')).not.toBeInTheDocument();
    expect(screen.getByText('1 respons valid dari 4 · 2 NA · 1 belum dijawab')).toBeInTheDocument();
    expect(screen.queryByText('Tujuan pengembangan')).not.toBeInTheDocument();
    expect(screen.queryByText('Tanggal diagnosis')).not.toBeInTheDocument();
    expect(screen.getByText('Pilihan program sedang tidak tersedia.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Lihat program/ })).not.toBeInTheDocument();
  });

  it('moves focus and marks the selected section after following an anchor', () => {
    render(<PEIndividualReport report={fixture} retentionUntil="2027-01-14T02:00:00Z" />);
    const target = screen.getByRole('region', { name: 'Analisis temuan' });
    target.scrollIntoView = vi.fn();
    const anchor = screen.getByRole('link', { name: 'Analisis temuan' });
    fireEvent.click(anchor);
    expect(target).toHaveFocus();
    expect(anchor).toHaveAttribute('aria-current', 'location');
    expect(target.scrollIntoView).toHaveBeenCalledOnce();
    window.history.replaceState(null, '', '/');
  });
});
