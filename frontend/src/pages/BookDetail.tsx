import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import toast from 'react-hot-toast';
import type { Book } from '@buggybooks/types';

export default function BookDetail() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, username } = useAuth();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [adding, setAdding] = useState(false);
  const [wishlistEntry, setWishlistEntry] = useState<{ key: string | null; saved: boolean }>({
    key: null,
    saved: false,
  });
  const [togglingWishlist, setTogglingWishlist] = useState(false);
  const mountedRef = useRef(true);
  const activeKey = isAuthenticated && username && id ? `${username}:${id}` : null;
  const activeKeyRef = useRef<string | null>(activeKey);
  const wishlistSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    activeKeyRef.current = activeKey;
    return () => {
      mountedRef.current = false;
    };
  }, [activeKey]);

  const inWishlist = activeKey !== null && wishlistEntry.key === activeKey && wishlistEntry.saved;

  useEffect(() => {
    if (!id) return;
    let ignore = false;
    api.getBookById(id)
      .then((data) => {
        if (!ignore) setBook(data);
      })
      .catch(() => {
        if (!ignore) setNotFound(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  useEffect(() => {
    if (!id || !isAuthenticated || !username) return;
    const key = `${username}:${id}`;
    const seq = ++wishlistSeqRef.current;
    api.getWishlist()
      .then((items) => {
        if (mountedRef.current && seq === wishlistSeqRef.current && activeKeyRef.current === key && Array.isArray(items)) {
          setWishlistEntry({ key, saved: items.some((item) => item.id === id) });
        }
      })
      .catch(() => {
        // Non-blocking
      });
  }, [id, isAuthenticated, username]);

  const handleAddToCart = () => {
    if (!book) return;
    setAdding(true);
    api.addToCart(book.id)
      .then(() => {
        toast.success(`"${book.title}" added to cart!`);
      })
      .catch(() => {
        toast.error('Failed to add to cart.');
      })
      .finally(() => setAdding(false));
  };

  const handleToggleWishlist = async () => {
    if (!book || !isAuthenticated || !username || togglingWishlist) return;
    const key = `${username}:${book.id}`;
    const currentlySaved = inWishlist;
    const seq = ++wishlistSeqRef.current;
    setTogglingWishlist(true);
    try {
      const res = currentlySaved
        ? await api.removeFromWishlist(book.id)
        : await api.addToWishlist(book.id);
      if (!res || !Array.isArray(res.items)) return;
      if (mountedRef.current && activeKeyRef.current === key && seq === wishlistSeqRef.current) {
        setWishlistEntry({ key, saved: res.items.some((item) => item.id === book.id) });
        toast.success(
          currentlySaved
            ? `"${book.title}" removed from wishlist.`
            : `"${book.title}" saved to wishlist!`,
        );
      }
    } catch {
      if (mountedRef.current && activeKeyRef.current === key) {
        toast.error(currentlySaved ? 'Failed to remove from wishlist.' : 'Failed to save to wishlist.');
      }
    } finally {
      if (mountedRef.current) {
        setTogglingWishlist(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="book-detail-container">
        <p className="catalog-loading">Loading book details...</p>
      </div>
    );
  }

  if (notFound || !book) {
    return (
      <div className="book-detail-container">
        <h1>Book Not Found</h1>
        <p>The book you're looking for doesn't exist.</p>
        <Link to="/" className="action-btn-primary" style={{ display: 'inline-flex', textDecoration: 'none' }}>
          ← Back to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="book-detail-container" id={`book-detail-${book.id}`}>
      <Link to="/" className="book-detail-back" id="book-detail-back-link">
        ← Back to Catalog
      </Link>

      <div className="book-detail-card">
        <div className="book-detail-image-col">
          <img
            src={book.image}
            alt={book.title}
            className="book-detail-cover"
            id="book-detail-cover-img"
          />
          {book.genre && (
            <span className="book-genre-tag book-genre-tag-lg" id="book-detail-genre">
              {book.genre}
            </span>
          )}
        </div>

        <div className="book-detail-info-col">
          <h1 className="book-detail-title" id="book-detail-title">{book.title}</h1>
          <p className="book-detail-author" id="book-detail-author">by {book.author}</p>

          {book.description && (
            <p className="book-detail-description" id="book-detail-description">
              {book.description}
            </p>
          )}

          <div className="book-detail-price-row">
            <span className="book-detail-price" id="book-detail-price">
              ${book.price.toFixed(2)}
            </span>
          </div>

          <button
            className="action-btn-primary"
            id="book-detail-add-to-cart"
            onClick={handleAddToCart}
            disabled={adding}
            style={{ marginTop: '1.5rem', width: '100%' }}
          >
            {adding ? (
              <><span className="spinner"></span> Adding to Cart...</>
            ) : 'Add to Cart'}
          </button>

          {isAuthenticated && (
            <button
              type="button"
              className={`wishlist-toggle-btn book-detail-wishlist-btn${inWishlist ? ' is-saved' : ''}`}
              id="book-detail-wishlist-btn"
              aria-pressed={inWishlist}
              aria-label={inWishlist ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
              disabled={togglingWishlist}
              onClick={() => void handleToggleWishlist()}
            >
              <span aria-hidden="true">{inWishlist ? '♥' : '♡'}</span>{' '}
              {inWishlist ? 'In Wishlist' : 'Save to Wishlist'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
