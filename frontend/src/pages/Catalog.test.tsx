import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Catalog from './Catalog';
import { AuthProvider } from '../AuthContext';
import { api } from '../api';
import { vi, afterEach } from 'vitest';

// Mock the api module
vi.mock('../api', () => ({
  api: {
    getBooks: vi.fn(),
    addToCart: vi.fn(),
    getCart: vi.fn().mockResolvedValue([]),
    getWishlist: vi.fn().mockResolvedValue([]),
    addToWishlist: vi.fn(),
    removeFromWishlist: vi.fn(),
  }
}));

// Mock react-hot-toast
vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

describe('Catalog Component Features', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renders books from a paginated response', async () => {
    const mockData = {
      books: [
        { id: '1', title: 'Test Book 1', author: 'Author One', price: 9.99, image: 'img1.png', genre: 'Classic' },
        { id: '2', title: 'Test Book 2', author: 'Author Two', price: 14.99, image: 'img2.png' }
      ],
      total: 2,
      page: 1,
      totalPages: 1,
      limit: 8
    };
    vi.mocked(api.getBooks).mockResolvedValue(mockData);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText('Book Catalog')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('Test Book 1')).toBeInTheDocument();
      expect(screen.getByText('Classic')).toBeInTheDocument();
    });

    const tableElements = document.querySelectorAll('.complex-item-box-alpha');
    expect(tableElements.length).toBe(2);
  });

  it('filters results when search is performed', async () => {
    const initialData = {
      books: [{ id: '1', title: 'Great Gatsby', author: 'F. Scott', price: 10.99, image: 'g.png' }],
      total: 1, page: 1, totalPages: 1, limit: 8
    };
    const filteredData = {
      books: [{ id: '2', title: '1984', author: 'George Orwell', price: 12, image: '1984.png' }],
      total: 1, page: 1, totalPages: 1, limit: 8
    };

    vi.mocked(api.getBooks)
      .mockResolvedValueOnce(initialData)
      .mockResolvedValueOnce(filteredData);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Great Gatsby')).toBeInTheDocument());

    const searchInput = screen.getByPlaceholderText(/search by title/i);
    const searchBtn = screen.getByRole('button', { name: /search/i });

    fireEvent.change(searchInput, { target: { value: '1984' } });
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(api.getBooks).toHaveBeenCalledWith(expect.objectContaining({ q: '1984' }));
      expect(screen.getByText('1984')).toBeInTheDocument();
    });
  });

  it('changes page when pagination buttons are clicked', async () => {
    const page1Data = {
      books: Array(8).fill(null).map((_, i) => ({ id: `${i}`, title: `Book ${i}`, author: 'A', price: 1, image: 'i.png' })),
      total: 15, page: 1, totalPages: 2, limit: 8
    };
    const page2Data = {
      books: Array(7).fill(null).map((_, i) => ({ id: `${i+8}`, title: `Book ${i+8}`, author: 'A', price: 1, image: 'i.png' })),
      total: 15, page: 2, totalPages: 2, limit: 8
    };

    vi.mocked(api.getBooks)
      .mockResolvedValueOnce(page1Data)
      .mockResolvedValueOnce(page2Data);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Book 0')).toBeInTheDocument());

    const nextBtn = screen.getByText('Next →');
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(api.getBooks).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }));
      expect(screen.getByText('Book 8')).toBeInTheDocument();
    });
  });

  it('hides wishlist toggle and skips wishlist fetch when unauthenticated', async () => {
    vi.mocked(api.getBooks).mockResolvedValue({
      books: [{ id: '1', title: 'Test Book 1', author: 'Author One', price: 9.99, image: 'img1.png' }],
      total: 1, page: 1, totalPages: 1, limit: 8
    });

    render(
      <AuthProvider>
        <MemoryRouter>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Test Book 1')).toBeInTheDocument());
    expect(document.getElementById('wishlist-toggle-1')).not.toBeInTheDocument();
    expect(api.getWishlist).not.toHaveBeenCalled();
  });

  it('renders wishlist toggle and saves/removes book when authenticated', async () => {
    localStorage.setItem('authUser', 'testuser');
    vi.mocked(api.getBooks).mockResolvedValue({
      books: [{ id: '1', title: 'Test Book 1', author: 'Author One', price: 9.99, image: 'img1.png' }],
      total: 1, page: 1, totalPages: 1, limit: 8
    });
    vi.mocked(api.getWishlist).mockResolvedValue([]);
    vi.mocked(api.addToWishlist).mockResolvedValue({
      added: true,
      items: [{ id: '1', title: 'Test Book 1', author: 'Author One', price: 9.99, image: 'img1.png', priority: 1, addedAt: '2027-01-01T00:00:00.000Z' }]
    });
    vi.mocked(api.removeFromWishlist).mockResolvedValue({ items: [] });

    render(
      <AuthProvider>
        <MemoryRouter>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByText('Test Book 1')).toBeInTheDocument());
    const toggleBtn = document.getElementById('wishlist-toggle-1') as HTMLButtonElement;
    expect(toggleBtn).toBeInTheDocument();
    expect(toggleBtn).toHaveTextContent('Save to Wishlist');

    fireEvent.click(toggleBtn);
    await waitFor(() => expect(api.addToWishlist).toHaveBeenCalledWith('1'));
    await waitFor(() => expect(toggleBtn).toHaveTextContent('In Wishlist'));

    fireEvent.click(toggleBtn);
    await waitFor(() => expect(api.removeFromWishlist).toHaveBeenCalledWith('1'));
    await waitFor(() => expect(toggleBtn).toHaveTextContent('Save to Wishlist'));
  });

  it('uses virtualized infinite-scroll mode via ?mode=virtual, loads next page on scroll, and resets on search', async () => {
    const page1 = {
      books: Array.from({ length: 5 }, (_, i) => ({
        id: String(i + 1),
        title: `Virtual Book ${i + 1}`,
        author: `Author ${i + 1}`,
        price: 10,
        image: `v${i + 1}.png`,
      })),
      total: 8,
      page: 1,
      totalPages: 2,
      limit: 5,
    };
    const page2 = {
      books: Array.from({ length: 3 }, (_, i) => ({
        id: String(i + 6),
        title: `Virtual Book ${i + 6}`,
        author: `Author ${i + 6}`,
        price: 12,
        image: `v${i + 6}.png`,
      })),
      total: 8,
      page: 2,
      totalPages: 2,
      limit: 5,
    };
    const searchPage1 = {
      books: [{ id: '2', title: 'Virtual Book 2', author: 'Author 2', price: 10, image: 'v2.png' }],
      total: 1,
      page: 1,
      totalPages: 1,
      limit: 5,
    };

    vi.mocked(api.getBooks)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2)
      .mockResolvedValueOnce(searchPage1)
      .mockResolvedValueOnce(page1);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/?mode=virtual']}>
          <Catalog />
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-loaded-count', '5');
    });
    expect(document.getElementById('catalog-pagination')).not.toBeInTheDocument();
    expect(api.getBooks).toHaveBeenCalledWith({ q: '', page: 1, limit: 5 });

    const viewport = document.getElementById('virtual-catalog-viewport')!;
    Object.defineProperty(viewport, 'clientHeight', { value: 480, configurable: true });
    Object.defineProperty(viewport, 'scrollTop', { value: 300, configurable: true, writable: true });
    fireEvent.scroll(viewport);

    await waitFor(() => {
      expect(api.getBooks).toHaveBeenCalledWith({ q: '', page: 2, limit: 5 });
      expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-loaded-count', '8');
    });

    fireEvent.change(screen.getByPlaceholderText(/search by title/i), { target: { value: 'Book 2' } });
    fireEvent.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(api.getBooks).toHaveBeenCalledWith({ q: 'Book 2', page: 1, limit: 5 });
      expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-total-books', '1');
    });

    fireEvent.click(document.getElementById('book-search-clear-btn')!);
    await waitFor(() => {
      expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-total-books', '8');
      expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-window-start', '0');
    });
  });
});
