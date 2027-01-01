import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BookDetail from './BookDetail';
import { AuthProvider } from '../AuthContext';
import { api } from '../api';
import { vi, afterEach } from 'vitest';

// Mock the api module
vi.mock('../api', () => ({
  api: {
    getBookById: vi.fn(),
    addToCart: vi.fn(),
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

describe('BookDetail Component', () => {
  const mockBook = {
    id: '1',
    title: 'Detail Test Book',
    author: 'Detail Author',
    price: 19.99,
    image: 'detail.png',
    genre: 'Mystery',
    description: 'This is a test description.'
  };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(api.getWishlist).mockResolvedValue([]);
  });

  afterEach(() => {
    localStorage.clear();
  });

  const renderBookDetail = (initialPath = '/books/1') => render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/books/:id" element={<BookDetail />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );

  it('renders book details correctly', async () => {
    vi.mocked(api.getBookById).mockResolvedValue(mockBook);

    renderBookDetail('/books/1');

    await waitFor(() => {
      expect(screen.getByText('Detail Test Book')).toBeInTheDocument();
      expect(screen.getByText('by Detail Author')).toBeInTheDocument();
      expect(screen.getByText('$19.99')).toBeInTheDocument();
      expect(screen.getByText('Mystery')).toBeInTheDocument();
      expect(screen.getByText('This is a test description.')).toBeInTheDocument();
    });
  });

  it('shows not found state when book does not exist', async () => {
    vi.mocked(api.getBookById).mockRejectedValue(new Error('Not Found'));

    renderBookDetail('/books/999');

    await waitFor(() => {
      expect(screen.getByText('Book Not Found')).toBeInTheDocument();
      expect(screen.getByText(/back to catalog/i)).toBeInTheDocument();
    });
  });

  it('calls addToCart when add button is clicked', async () => {
    vi.mocked(api.getBookById).mockResolvedValue(mockBook);
    vi.mocked(api.addToCart).mockResolvedValue([{ id: '1', title: 'Detail Test Book', price: 19.99 }]);

    renderBookDetail('/books/1');

    await waitFor(() => screen.getByText('Add to Cart'));

    const addBtn = screen.getByText('Add to Cart');
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(api.addToCart).toHaveBeenCalledWith('1');
    });
  });

  it('hides wishlist toggle and skips wishlist fetch when unauthenticated', async () => {
    vi.mocked(api.getBookById).mockResolvedValue(mockBook);

    renderBookDetail('/books/1');

    await waitFor(() => expect(screen.getByText('Detail Test Book')).toBeInTheDocument());
    expect(document.getElementById('book-detail-wishlist-btn')).not.toBeInTheDocument();
    expect(api.getWishlist).not.toHaveBeenCalled();
  });

  it('toggles wishlist state when authenticated', async () => {
    localStorage.setItem('authUser', 'testuser');
    vi.mocked(api.getBookById).mockResolvedValue(mockBook);
    vi.mocked(api.getWishlist).mockResolvedValue([]);
    vi.mocked(api.addToWishlist).mockResolvedValue({
      added: true,
      items: [{ ...mockBook, priority: 1, addedAt: '2027-01-01T00:00:00.000Z' }],
    });
    vi.mocked(api.removeFromWishlist).mockResolvedValue({ items: [] });

    renderBookDetail('/books/1');

    await waitFor(() => expect(screen.getByText('Detail Test Book')).toBeInTheDocument());
    const wishlistBtn = document.getElementById('book-detail-wishlist-btn') as HTMLButtonElement;
    expect(wishlistBtn).toBeInTheDocument();
    expect(wishlistBtn).toHaveTextContent('Save to Wishlist');

    fireEvent.click(wishlistBtn);
    await waitFor(() => expect(api.addToWishlist).toHaveBeenCalledWith('1'));
    await waitFor(() => expect(wishlistBtn).toHaveTextContent('In Wishlist'));

    fireEvent.click(wishlistBtn);
    await waitFor(() => expect(api.removeFromWishlist).toHaveBeenCalledWith('1'));
    await waitFor(() => expect(wishlistBtn).toHaveTextContent('Save to Wishlist'));
  });
});
