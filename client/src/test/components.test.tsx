import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Pagination, pageList } from '../components/Pagination';

// master doc test 24
describe('Pagination', () => {
  it('calls back with the chosen page and disables Previous on page 1', async () => {
    const user = userEvent.setup();
    const onPage = jest.fn();
    render(<Pagination page={1} totalPages={5} total={58} pageSize={12} onPage={onPage} />);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Showing 1–12 of 58')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(onPage).toHaveBeenLastCalledWith(3);
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPage).toHaveBeenLastCalledWith(2);
  });

  it('disables Next on the last page', () => {
    render(<Pagination page={5} totalPages={5} onPage={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('collapses long page lists around the current page', () => {
    expect(pageList(6, 12)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12]);
    expect(pageList(2, 4)).toEqual([1, 2, 3, 4]);
  });
});
