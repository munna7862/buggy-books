import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../AuthContext';
import { useChaos } from '../ChaosContext';
import { useBooks } from '../hooks/useBooks';
import { useInfiniteBooks } from '../hooks/useInfiniteBooks';
import { useCart } from '../hooks/useCart';
import VirtualizedCatalogList from '../components/catalog/VirtualizedCatalogList';
import { api } from '../api';

const EMPTY_SET: Set<string> = new Set();

export default function Catalog() {
  const { isAuthenticated, username } = useAuth();
  const { config } = useChaos();
  const [searchParams] = useSearchParams();
  const injectA11yViolations = config?.injectA11yViolations;
  const isVirtualMode = Boolean(config?.useVirtualizedCatalog) || searchParams.get('mode') === 'virtual';

  const {
    books,
    query,
    inputValue,
    setInputValue,
    page,
    totalPages,
    total,
    loading,
    search,
    changePage
  } = useBooks({ enabled: !isVirtualMode });

  const infiniteBooks = useInfiniteBooks({
    enabled: isVirtualMode,
    query,
    limit: 5,
  });

  const activeTotal = isVirtualMode ? infiniteBooks.total : total;
  const activeLoading = isVirtualMode ? infiniteBooks.loading : loading;

  const { addToCart, addingId } = useCart();
  const [wishlistState, setWishlistState] = useState<{ owner: string | null; ids: Set<string> }>({
    owner: null,
    ids: EMPTY_SET,
  });
  const [togglingWishlistIds, setTogglingWishlistIds] = useState<Set<string>>(() => new Set());
  const mountedRef = useRef(true);
  const wishlistSeqRef = useRef(0);
  const currentUserRef = useRef<string | null>(isAuthenticated ? username : null);

  useEffect(() => {
    mountedRef.current = true;
    currentUserRef.current = isAuthenticated ? username : null;
    return () => {
      mountedRef.current = false;
    };
  }, [isAuthenticated, username]);

  const wishlistedIds = isAuthenticated && username && wishlistState.owner === username
    ? wishlistState.ids
    : EMPTY_SET;

  useEffect(() => {
    if (!isAuthenticated || !username) {
      return;
    }
    const seq = ++wishlistSeqRef.current;
    const owner = username;
    api.getWishlist()
      .then((items) => {
        if (mountedRef.current && seq === wishlistSeqRef.current && currentUserRef.current === owner && Array.isArray(items)) {
          setWishlistState({ owner, ids: new Set(items.map((item) => item.id)) });
        }
      })
      .catch(() => {
        // Non-blocking: catalog remains usable if wishlist fetch fails
      });
  }, [isAuthenticated, username]);

  const handleToggleWishlist = async (bookId: string, title: string) => {
    if (!isAuthenticated || !username || togglingWishlistIds.has(bookId)) return;
    const owner = username;
    const currentlySaved = wishlistedIds.has(bookId);
    const seq = ++wishlistSeqRef.current;
    setTogglingWishlistIds((prev) => {
      const next = new Set(prev);
      next.add(bookId);
      return next;
    });
    try {
      const res = currentlySaved
        ? await api.removeFromWishlist(bookId)
        : await api.addToWishlist(bookId);
      if (!res || !Array.isArray(res.items)) return;
      if (mountedRef.current && currentUserRef.current === owner && seq === wishlistSeqRef.current) {
        setWishlistState({ owner, ids: new Set(res.items.map((item) => item.id)) });
        toast.success(
          currentlySaved
            ? `"${title}" removed from wishlist.`
            : `"${title}" saved to wishlist!`,
        );
      }
    } catch {
      if (mountedRef.current && currentUserRef.current === owner) {
        toast.error(currentlySaved ? 'Failed to remove from wishlist.' : 'Failed to save to wishlist.');
      }
    } finally {
      if (mountedRef.current) {
        setTogglingWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(bookId);
          return next;
        });
      }
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    search(inputValue);
  };

  const handleClear = () => {
    setInputValue('');
    search('');
  };

  return (
    <div>
      <h1>Book Catalog</h1>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="catalog-search-form">
        <input
          type="text"
          placeholder="Search by title, author, or genre..."
          className="catalog-search-input"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          id="book-search-input"
          {...(!injectA11yViolations ? { 'aria-label': 'Search books' } : {})}
        />
        <button type="submit" className="catalog-search-btn" id="book-search-btn">Search</button>
        {query && (
          <button
            type="button"
            className="catalog-clear-btn"
            id="book-search-clear-btn"
            onClick={handleClear}
          >
            Clear
          </button>
        )}
      </form>

      {/* Result Count */}
      {!activeLoading && (
        <p 
          className="catalog-result-count"
          style={injectA11yViolations ? { color: '#eaeaea', background: '#ffffff', padding: '4px' } : undefined}
        >
          {query
            ? `${activeTotal} result${activeTotal !== 1 ? 's' : ''} for "${query}"`
            : `${activeTotal} books available`}
        </p>
      )}

      {activeLoading && <p className="catalog-loading">Loading books...</p>}

      {isVirtualMode ? (
        <VirtualizedCatalogList
          key={query}
          books={infiniteBooks.books}
          total={infiniteBooks.total}
          loading={infiniteBooks.loading}
          loadingMore={infiniteBooks.loadingMore}
          hasMore={infiniteBooks.hasMore}
          error={infiniteBooks.error}
          query={query}
          isAuthenticated={isAuthenticated}
          wishlistedIds={wishlistedIds}
          togglingWishlistIds={togglingWishlistIds}
          addingId={addingId}
          injectA11yViolations={injectA11yViolations}
          onAddToCart={(bookId) => void addToCart(bookId)}
          onToggleWishlist={(bookId, title) => void handleToggleWishlist(bookId, title)}
          onLoadMore={infiniteBooks.loadMore}
          onRetry={infiniteBooks.retry}
        />
      ) : (
        <>
          {/* Book Grid */}
          <div className="layout-wrapper-xyz987">
            {books.map((b) => {
              const isSaved = isAuthenticated && wishlistedIds.has(b.id);
              return (
                <div key={b.id} className="complex-item-box-alpha">
                  <div className="image-cell-omega">
                    <Link to={`/books/${b.id}`}>
                      <img 
                        src={b.image} 
                        className="catalog-book-cover" 
                        {...(!injectA11yViolations ? { alt: b.title } : {})}
                      />
                    </Link>
                  </div>
                  <div className="info-cell-beta">
                    {b.genre && <span className="book-genre-tag">{b.genre}</span>}
                    <h3 className="title-variant-2">
                      <Link to={`/books/${b.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                        {b.title}
                      </Link>
                    </h3>
                    <p className="author-meta-tag">{b.author}</p>
                    <p className="price-tag-value">${b.price.toFixed(2)}</p>
                    <button
                      className="action-btn-primary dynamic-l1"
                      onClick={() => addToCart(b.id)}
                      disabled={addingId === b.id}
                      id={`add-to-cart-${b.id}`}
                    >
                      {addingId === b.id ? (
                        <><span className="spinner"></span> Processing...</>
                      ) : 'Add to Cart'}
                    </button>
                    {isAuthenticated && (
                      <button
                        type="button"
                        className={`wishlist-toggle-btn${isSaved ? ' is-saved' : ''}`}
                        id={`wishlist-toggle-${b.id}`}
                        aria-pressed={isSaved}
                        aria-label={isSaved ? `Remove ${b.title} from wishlist` : `Save ${b.title} to wishlist`}
                        disabled={togglingWishlistIds.has(b.id)}
                        onClick={() => void handleToggleWishlist(b.id, b.title)}
                      >
                        <span aria-hidden="true">{isSaved ? '♥' : '♡'}</span>{' '}
                        {isSaved ? 'In Wishlist' : 'Save to Wishlist'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Empty state */}
          {!loading && books.length === 0 && (
            <div className="catalog-empty">
              <p>No books found{query ? ` for "${query}"` : ''}.</p>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="catalog-pagination" id="catalog-pagination">
              <button
                className="page-btn"
                id="pagination-prev"
                onClick={() => changePage(Math.max(1, page - 1))}
                disabled={page === 1}
              >
                ← Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  className={`page-btn ${p === page ? 'page-btn-active' : ''}`}
                  id={`pagination-page-${p}`}
                  onClick={() => changePage(p)}
                >
                  {p}
                </button>
              ))}
              <button
                className="page-btn"
                id="pagination-next"
                onClick={() => changePage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
