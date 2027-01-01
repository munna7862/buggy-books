import { useEffect, useRef, useState, type UIEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Book } from '@buggybooks/types';

export const VIRTUAL_ROW_HEIGHT = 172;
export const VIRTUAL_MOBILE_ROW_HEIGHT = 236;
export const VIRTUAL_VIEWPORT_HEIGHT = 480;
export const VIRTUAL_OVERSCAN = 1;
const FOOTER_HEIGHT = 72;
const MOBILE_MEDIA_QUERY = '(max-width: 720px)';

function getInitialIsMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

interface VirtualizedCatalogListProps {
  books: Book[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  query: string;
  isAuthenticated: boolean;
  wishlistedIds: Set<string>;
  togglingWishlistIds: Set<string>;
  addingId: string | null;
  injectA11yViolations?: boolean;
  onAddToCart: (bookId: string) => void;
  onToggleWishlist: (bookId: string, title: string) => void;
  onLoadMore: () => void;
  onRetry: () => void;
}

export default function VirtualizedCatalogList({
  books,
  total,
  loading,
  loadingMore,
  hasMore,
  error,
  query,
  isAuthenticated,
  wishlistedIds,
  togglingWishlistIds,
  addingId,
  injectA11yViolations,
  onAddToCart,
  onToggleWishlist,
  onLoadMore,
  onRetry,
}: VirtualizedCatalogListProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(VIRTUAL_VIEWPORT_HEIGHT);
  const [isMobile, setIsMobile] = useState<boolean>(getInitialIsMobile);

  const rowHeight = isMobile ? VIRTUAL_MOBILE_ROW_HEIGHT : VIRTUAL_ROW_HEIGHT;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const showViewport = books.length > 0;

  useEffect(() => {
    if (!showViewport) return;
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      if (el.clientHeight > 0) {
        setViewportHeight(el.clientHeight);
      }
    };
    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [showViewport]);

  useEffect(() => {
    const root = viewportRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMore || loadingMore || loading || error) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { root, rootMargin: '120px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, error, books.length, onLoadMore]);

  if (loading && books.length === 0) {
    return null;
  }

  if (error && books.length === 0) {
    return (
      <div id="virtual-catalog-error" className="virtual-catalog-error" role="alert">
        <p>{error}</p>
        <button
          type="button"
          id="virtual-catalog-retry-btn"
          className="action-btn-primary"
          onClick={onRetry}
        >
          Retry Loading Books
        </button>
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="catalog-empty">
        <p>No books found{query ? ` for "${query}"` : ''}.</p>
      </div>
    );
  }

  const effectiveHeight = viewportHeight > 0 ? viewportHeight : VIRTUAL_VIEWPORT_HEIGHT;
  const totalSpacerHeight = books.length * rowHeight + FOOTER_HEIGHT;
  const maxScrollTop = Math.max(0, totalSpacerHeight - effectiveHeight);
  const clampedScrollTop = Math.min(Math.max(0, scrollTop), maxScrollTop);
  const startIndex = Math.max(0, Math.floor(clampedScrollTop / rowHeight) - VIRTUAL_OVERSCAN);
  const endIndex = Math.min(
    books.length,
    Math.ceil((clampedScrollTop + effectiveHeight) / rowHeight) + VIRTUAL_OVERSCAN,
  );
  const visibleSlice = books.slice(startIndex, endIndex);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    setScrollTop(el.scrollTop);
    const viewHeight = el.clientHeight > 0 ? el.clientHeight : VIRTUAL_VIEWPORT_HEIGHT;
    if (
      hasMore &&
      !loadingMore &&
      !loading &&
      !error &&
      el.scrollTop + viewHeight >= books.length * rowHeight - rowHeight
    ) {
      onLoadMore();
    }
  };

  return (
    <div className="virtual-catalog-wrapper">
      <div id="virtual-catalog-banner" className="virtual-catalog-banner">
        Virtualized Infinite-Scroll Mode — Rendered {visibleSlice.length} DOM rows · Loaded {books.length} of {total} books
      </div>
      <div id="virtual-catalog-announcement" className="sr-only" role="status" aria-live="polite">
        Loaded {books.length} of {total} books
      </div>

      <div
        ref={viewportRef}
        id="virtual-catalog-viewport"
        className="virtual-catalog-viewport"
        role="region"
        aria-label="Virtualized Book Catalog"
        tabIndex={0}
        onScroll={handleScroll}
        data-total-books={total}
        data-loaded-count={books.length}
        data-rendered-count={visibleSlice.length}
        data-window-start={startIndex}
        data-window-end={endIndex}
      >
        <div
          id="virtual-catalog-spacer"
          className="virtual-catalog-spacer"
          style={{ height: `${totalSpacerHeight}px` }}
        >
          {visibleSlice.map((b, offset) => {
            const absoluteIndex = startIndex + offset;
            const isSaved = isAuthenticated && wishlistedIds.has(b.id);
            return (
              <div
                key={b.id}
                id={`virtual-book-row-${b.id}`}
                data-book-id={b.id}
                data-virtual-index={absoluteIndex}
                className="virtual-book-row complex-item-box-alpha"
                style={{
                  transform: `translateY(${absoluteIndex * rowHeight}px)`,
                  height: `${rowHeight}px`,
                }}
              >
                <div className="virtual-book-cover-cell">
                  <Link to={`/books/${b.id}`}>
                    <img
                      src={b.image}
                      className="virtual-book-cover catalog-book-cover"
                      {...(!injectA11yViolations ? { alt: b.title } : {})}
                    />
                  </Link>
                </div>

                <div className="info-cell-beta virtual-book-info">
                  {b.genre && <span className="book-genre-tag">{b.genre}</span>}
                  <h3 className="title-variant-2 virtual-book-title">
                    <Link to={`/books/${b.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      {b.title}
                    </Link>
                  </h3>
                  <p className="author-meta-tag">{b.author}</p>
                  <p className="price-tag-value">${b.price.toFixed(2)}</p>
                </div>

                <div className="virtual-book-actions">
                  <button
                    className="action-btn-primary dynamic-l1"
                    onClick={() => onAddToCart(b.id)}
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
                      onClick={() => onToggleWishlist(b.id, b.title)}
                    >
                      <span aria-hidden="true">{isSaved ? '♥' : '♡'}</span>{' '}
                      {isSaved ? 'In Wishlist' : 'Save to Wishlist'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div
            ref={sentinelRef}
            id="virtual-catalog-sentinel"
            className="virtual-catalog-footer"
            style={{ transform: `translateY(${books.length * rowHeight}px)` }}
          >
            {error ? (
              <div id="virtual-catalog-error" className="virtual-catalog-inline-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  id="virtual-catalog-retry-btn"
                  className="virtual-load-more-btn"
                  onClick={onRetry}
                >
                  Retry
                </button>
              </div>
            ) : loadingMore ? (
              <p id="virtual-catalog-loading-more" className="virtual-catalog-hint" role="status">
                Loading more books...
              </p>
            ) : hasMore ? (
              <div className="virtual-catalog-more-row">
                <span className="virtual-catalog-hint">Scroll down to load more books...</span>
                <button
                  type="button"
                  id="virtual-load-more-btn"
                  className="virtual-load-more-btn"
                  onClick={onLoadMore}
                >
                  Load more books
                </button>
              </div>
            ) : books.length > 0 ? (
              <p id="virtual-catalog-end" className="virtual-catalog-end">
                All {total} books loaded
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
