import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination } from '../components/Pagination.jsx';
import { parseCode } from '../pages/play/Scan.jsx';
import { passwordStrength, rules } from '../lib/validators.js';

describe('Pagination', () => {
  it('summarises the current window and disables Previous on the first page', () => {
    render(<Pagination pagination={{ page: 1, pageSize: 15, total: 47, totalPages: 4 }} onPage={() => {}} label="rows" />);
    expect(screen.getByText('1–15 of 47 rows')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();
  });

  it('asks the parent for the next page (server-side paging)', async () => {
    const onPage = vi.fn();
    render(<Pagination pagination={{ page: 4, pageSize: 15, total: 47, totalPages: 4 }} onPage={onPage} />);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(onPage).toHaveBeenCalledWith(3);
  });
});

describe('QR code parsing', () => {
  it('reads the artifact code from a MuseQuest QR link or a bare code', () => {
    expect(parseCode('https://musequest.vercel.app/play/scan?code=NVM-001')).toBe('NVM-001');
    expect(parseCode('  pmm-002 ')).toBe('PMM-002');
    expect(parseCode('https://example.com/elsewhere')).toBe('');
  });
});

describe('validators', () => {
  it('mirror the API rules', () => {
    expect(rules.artifactCode('NVM-001')).toBeNull();
    expect(rules.artifactCode('no spaces')).toMatch(/letters, numbers or dashes/);
    expect(rules.slug('nile-valley')).toBeNull();
    expect(rules.slug('Nile Valley')).not.toBeNull();
    expect(rules.dateRange('2026-12-03', '2026-12-01')).toMatch(/on or after/);
    expect(passwordStrength('scarab2026')).toBeLessThan(passwordStrength('Scarab#2026-long'));
  });
});
