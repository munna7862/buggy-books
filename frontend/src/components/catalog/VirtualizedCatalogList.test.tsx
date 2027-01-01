import { render, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, afterEach } from 'vitest';
import VirtualizedCatalogList, { VIRTUAL_ROW_HEIGHT } from './VirtualizedCatalogList';
import type { Book } from '@buggybooks/types';

function makeBooks(count: number): Book[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: String(idx + 1),
    title: `Book Title ${idx + 1}`,
    author: `Author ${idx + 1}`,
    price: 10 + idx,
    genre: 'Classic',
    image: `book-${idx + 1}.png`,
  }));
}

describe('VirtualizedCatalogList', () => {
  const baseProps = {
    total: 15,
    loading: false,
    loadingMore: false,
    hasMore: false,
    error: null,
    query: '',
    isAuthenticated: false,
    wishlistedIds: new Set<string>(),
    togglingWishlistIds: new Set<string>(),
    addingId: null,
    onAddToCart: vi.fn(),
    onToggleWishlist: vi.fn(),
    onLoadMore: vi.fn(),
    onRetry: vi.fn(),
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns null during initial loading before any books arrive', () => {
    const { container } = render(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={[]} total={0} loading={true} />
      </MemoryRouter>,
    );
    expect(container.firstChild).toBeNull();
  });

  it('mounts only the initial DOM window and unmounts offscreen rows', () => {
    render(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={makeBooks(15)} />
      </MemoryRouter>,
    );

    expect(document.getElementById('virtual-book-row-1')).toBeInTheDocument();
    expect(document.getElementById('virtual-book-row-4')).toBeInTheDocument();
    expect(document.getElementById('virtual-book-row-15')).not.toBeInTheDocument();
    expect(document.getElementById('virtual-catalog-viewport')).toHaveAttribute('data-rendered-count', '4');
    const banner = document.getElementById('virtual-catalog-banner')!;
    expect(banner).toHaveTextContent('Rendered 4 DOM rows');
    expect(banner).not.toHaveAttribute('aria-live');
    expect(document.getElementById('virtual-catalog-announcement')).toHaveAttribute('aria-live', 'polite');
  });

  it('recycles DOM rows on scroll to render bottom books and unmount top books', () => {
    render(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={makeBooks(15)} />
      </MemoryRouter>,
    );

    const viewport = document.getElementById('virtual-catalog-viewport')!;
    Object.defineProperty(viewport, 'clientHeight', { value: 480, configurable: true });
    Object.defineProperty(viewport, 'scrollTop', { value: 11 * VIRTUAL_ROW_HEIGHT, configurable: true, writable: true });

    fireEvent.scroll(viewport);

    expect(document.getElementById('virtual-book-row-1')).not.toBeInTheDocument();
    expect(document.getElementById('virtual-book-row-15')).toBeInTheDocument();
  });

  it('triggers onLoadMore near bottom, via load-more button, and via IntersectionObserver', () => {
    const onLoadMore = vi.fn();
    let ioCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | undefined;
    const ioDisconnect = vi.fn();

    class MockIntersectionObserver {
      constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
        ioCallback = cb;
      }
      observe() {}
      disconnect() {
        ioDisconnect();
      }
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    const { rerender, unmount } = render(
      <MemoryRouter>
        <VirtualizedCatalogList
          {...baseProps}
          books={makeBooks(5)}
          total={15}
          hasMore={true}
          onLoadMore={onLoadMore}
        />
      </MemoryRouter>,
    );

    ioCallback?.([{ isIntersecting: true }]);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    fireEvent.click(document.getElementById('virtual-load-more-btn')!);
    expect(onLoadMore).toHaveBeenCalledTimes(2);

    const viewport = document.getElementById('virtual-catalog-viewport')!;
    Object.defineProperty(viewport, 'clientHeight', { value: 480, configurable: true });
    Object.defineProperty(viewport, 'scrollTop', { value: 300, configurable: true, writable: true });
    fireEvent.scroll(viewport);
    expect(onLoadMore).toHaveBeenCalledTimes(3);

    rerender(
      <MemoryRouter>
        <VirtualizedCatalogList
          {...baseProps}
          books={makeBooks(5)}
          total={15}
          hasMore={true}
          loadingMore={true}
          onLoadMore={onLoadMore}
        />
      </MemoryRouter>,
    );

    fireEvent.scroll(viewport);
    expect(onLoadMore).toHaveBeenCalledTimes(3);
    expect(document.getElementById('virtual-catalog-loading-more')).toBeInTheDocument();

    unmount();
    expect(ioDisconnect).toHaveBeenCalled();
  });

  it('observes viewport height with ResizeObserver and disconnects on unmount', () => {
    const roDisconnect = vi.fn();
    class MockResizeObserver {
      observe() {}
      disconnect() {
        roDisconnect();
      }
    }
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    const { unmount } = render(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={makeBooks(5)} total={5} />
      </MemoryRouter>,
    );
    unmount();
    expect(roDisconnect).toHaveBeenCalledTimes(1);
  });

  it('renders empty state, full-page error retry, inline error retry, and end marker', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={[]} total={0} query="xyz" onRetry={onRetry} />
      </MemoryRouter>,
    );
    expect(document.querySelector('.catalog-empty')).toHaveTextContent('No books found for "xyz".');

    rerender(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={[]} total={0} error="Initial failure" onRetry={onRetry} />
      </MemoryRouter>,
    );
    expect(document.getElementById('virtual-catalog-error')).toHaveTextContent('Initial failure');
    fireEvent.click(document.getElementById('virtual-catalog-retry-btn')!);
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <VirtualizedCatalogList {...baseProps} books={makeBooks(15)} total={15} hasMore={false} onRetry={onRetry} />
      </MemoryRouter>,
    );
    expect(document.getElementById('virtual-catalog-end')).toHaveTextContent('All 15 books loaded');

    rerender(
      <MemoryRouter>
        <VirtualizedCatalogList
          {...baseProps}
          books={makeBooks(5)}
          total={15}
          hasMore={true}
          error="Network failed"
          onRetry={onRetry}
        />
      </MemoryRouter>,
    );
    expect(document.getElementById('virtual-catalog-error')).toHaveTextContent('Network failed');
    fireEvent.click(document.getElementById('virtual-catalog-retry-btn')!);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it('supports injectA11yViolations and authenticated wishlist toggle inside rows', () => {
    const onToggleWishlist = vi.fn();
    render(
      <MemoryRouter>
        <VirtualizedCatalogList
          {...baseProps}
          books={makeBooks(2)}
          total={2}
          isAuthenticated={true}
          wishlistedIds={new Set(['1'])}
          injectA11yViolations={true}
          onToggleWishlist={onToggleWishlist}
        />
      </MemoryRouter>,
    );

    const img = document.querySelector('#virtual-book-row-1 img')!;
    expect(img).not.toHaveAttribute('alt');

    const toggleBtn = document.getElementById('wishlist-toggle-1')!;
    expect(toggleBtn).toHaveTextContent('In Wishlist');
    fireEvent.click(toggleBtn);
    expect(onToggleWishlist).toHaveBeenCalledWith('1', 'Book Title 1');
  });
});
