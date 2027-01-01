import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import toast from 'react-hot-toast';
import Wishlist from './Wishlist';
import { api } from '../api';
import type { WishlistItem } from '@buggybooks/types';

vi.mock('../api', () => ({
  api: {
    getWishlist: vi.fn(),
    reorderWishlist: vi.fn(),
    moveWishlistItemToCart: vi.fn(),
    removeFromWishlist: vi.fn(),
    clearWishlist: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const sampleItems: WishlistItem[] = [
  { id: '1', title: 'Book One', author: 'Author A', price: 10.99, image: 'one.png', priority: 1, addedAt: '2027-01-01T00:00:00.000Z' },
  { id: '2', title: 'Book Two', author: 'Author B', price: 15.5, image: 'two.png', priority: 2, addedAt: '2027-01-01T00:01:00.000Z' },
  { id: '3', title: 'Book Three', author: 'Author C', price: 12.0, image: 'three.png', priority: 3, addedAt: '2027-01-01T00:02:00.000Z' },
];

describe('Wishlist Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty state when wishlist has no items', async () => {
    vi.mocked(api.getWishlist).mockResolvedValue([]);

    render(
      <MemoryRouter>
        <Wishlist />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Your reading wishlist is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Browse Catalog/i })).toHaveAttribute('href', '/');
  });

  it('renders prioritized items and reorders via HTML5 drag-and-drop', async () => {
    vi.mocked(api.getWishlist).mockResolvedValue(sampleItems);
    vi.mocked(api.reorderWishlist).mockResolvedValue({
      items: [
        { ...sampleItems[2], priority: 1 },
        { ...sampleItems[0], priority: 2 },
        { ...sampleItems[1], priority: 3 },
      ],
    });

    render(
      <MemoryRouter>
        <Wishlist />
      </MemoryRouter>,
    );

    const item1 = await screen.findByText('Book One');
    expect(item1).toBeInTheDocument();
    expect(document.getElementById('wishlist-priority-1')).toHaveTextContent('#1');
    expect(document.getElementById('wishlist-priority-2')).toHaveTextContent('#2');
    expect(document.getElementById('wishlist-priority-3')).toHaveTextContent('#3');

    const source = document.getElementById('wishlist-item-3')!;
    const target = document.getElementById('wishlist-item-1')!;
    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn(),
      getData: vi.fn(() => '3'),
    };

    fireEvent.dragStart(source, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });

    await waitFor(() => {
      expect(api.reorderWishlist).toHaveBeenCalledWith(['3', '1', '2']);
    });

    const renderedIds = Array.from(document.querySelectorAll('#wishlist-list > li')).map((el) =>
      el.getAttribute('data-book-id'),
    );
    expect(renderedIds).toEqual(['3', '1', '2']);
    expect(document.getElementById('wishlist-priority-3')).toHaveTextContent('#1');
  });

  it('supports accessible Move Up / Move Down buttons and boundary disabling', async () => {
    vi.mocked(api.getWishlist).mockResolvedValue(sampleItems);
    vi.mocked(api.reorderWishlist).mockResolvedValue({
      items: [
        { ...sampleItems[1], priority: 1 },
        { ...sampleItems[0], priority: 2 },
        { ...sampleItems[2], priority: 3 },
      ],
    });

    render(
      <MemoryRouter>
        <Wishlist />
      </MemoryRouter>,
    );

    await screen.findByText('Book One');

    expect(document.getElementById('wishlist-move-up-1')).toBeDisabled();
    expect(document.getElementById('wishlist-move-down-3')).toBeDisabled();

    fireEvent.click(document.getElementById('wishlist-move-down-1')!);

    await waitFor(() => {
      expect(api.reorderWishlist).toHaveBeenCalledWith(['2', '1', '3']);
    });

    expect(screen.getByRole('status')).toHaveTextContent('Moved "Book One" to priority #2');
  });

  it('rolls back order and shows error toast when reorder API fails', async () => {
    vi.mocked(api.getWishlist).mockResolvedValue(sampleItems);
    vi.mocked(api.reorderWishlist).mockRejectedValue(new Error('Server error'));

    render(
      <MemoryRouter>
        <Wishlist />
      </MemoryRouter>,
    );

    await screen.findByText('Book One');
    fireEvent.click(document.getElementById('wishlist-move-up-2')!);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Failed to save wishlist order.');
    });

    const renderedIds = Array.from(document.querySelectorAll('#wishlist-list > li')).map((el) =>
      el.getAttribute('data-book-id'),
    );
    expect(renderedIds).toEqual(['1', '2', '3']);
  });

  it('supports move to cart, remove item, and clear wishlist actions', async () => {
    vi.mocked(api.getWishlist).mockResolvedValue(sampleItems);
    vi.mocked(api.moveWishlistItemToCart).mockResolvedValue({
      wishlist: [
        { ...sampleItems[1], priority: 1 },
        { ...sampleItems[2], priority: 2 },
      ],
      cart: [],
    });
    vi.mocked(api.removeFromWishlist).mockResolvedValue({
      items: [{ ...sampleItems[2], priority: 1 }],
    });
    vi.mocked(api.clearWishlist).mockResolvedValue({ success: true, items: [] });

    render(
      <MemoryRouter>
        <Wishlist />
      </MemoryRouter>,
    );

    await screen.findByText('Book One');

    fireEvent.click(document.getElementById('wishlist-move-to-cart-1')!);
    await waitFor(() => {
      expect(api.moveWishlistItemToCart).toHaveBeenCalledWith('1');
    });
    expect(screen.queryByText('Book One')).not.toBeInTheDocument();

    fireEvent.click(document.getElementById('wishlist-remove-2')!);
    await waitFor(() => {
      expect(api.removeFromWishlist).toHaveBeenCalledWith('2');
    });
    expect(screen.queryByText('Book Two')).not.toBeInTheDocument();

    fireEvent.click(document.getElementById('wishlist-clear-btn')!);
    await waitFor(() => {
      expect(api.clearWishlist).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Your reading wishlist is empty.')).toBeInTheDocument();
  });
});
