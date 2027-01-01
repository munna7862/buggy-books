import { useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../hooks/useWishlist';

export default function Wishlist() {
  const {
    items,
    loading,
    savingOrder,
    clearing,
    busyBookId,
    isAnyBusy,
    statusMessage,
    reorderItems,
    moveItem,
    moveToCart,
    removeItem,
    clearWishlist,
  } = useWishlist();

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const draggedIdRef = useRef<string | null>(null);

  const handleDragStart = (e: DragEvent<HTMLLIElement>, bookId: string) => {
    if (isAnyBusy) {
      e.preventDefault();
      return;
    }
    draggedIdRef.current = bookId;
    setDraggedId(bookId);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', bookId);
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLLIElement>, targetId: string) => {
    e.preventDefault();
    if (draggedIdRef.current && draggedIdRef.current !== targetId) {
      setDragOverId(targetId);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLLIElement>, targetId: string) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    if (draggedIdRef.current && draggedIdRef.current !== targetId && dragOverId !== targetId) {
      setDragOverId(targetId);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLLIElement>, targetId: string) => {
    if (dragOverId === targetId && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverId(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLLIElement>, targetId: string) => {
    e.preventDefault();
    const sourceId = draggedIdRef.current || e.dataTransfer?.getData('text/plain') || '';
    draggedIdRef.current = null;
    setDraggedId(null);
    setDragOverId(null);

    if (isAnyBusy || !sourceId || sourceId === targetId) return;

    const currentIds = items.map((item) => item.id);
    const sourceIndex = currentIds.indexOf(sourceId);
    const targetIndex = currentIds.indexOf(targetId);
    if (sourceIndex === -1 || targetIndex === -1) return;

    const nextIds = [...currentIds];
    const [moved] = nextIds.splice(sourceIndex, 1);
    nextIds.splice(targetIndex, 0, moved);
    void reorderItems(nextIds, sourceId);
  };

  const handleDragEnd = () => {
    draggedIdRef.current = null;
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <div className="wishlist-page-container" id="wishlist-page">
      <div className="wishlist-header">
        <div>
          <h1>Reading Wishlist</h1>
          <p className="wishlist-subtitle">
            Drag and drop books (or use Up/Down controls) to prioritize your reading list.
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            id="wishlist-clear-btn"
            className="cart-clear-btn"
            onClick={() => void clearWishlist()}
            disabled={isAnyBusy}
          >
            {clearing ? 'Clearing...' : savingOrder ? 'Saving...' : 'Clear Wishlist'}
          </button>
        )}
      </div>

      <div
        id="wishlist-status"
        role="status"
        aria-live="polite"
        className={statusMessage ? 'wishlist-status-banner' : 'sr-only'}
      >
        {statusMessage}
      </div>

      {loading ? (
        <p className="catalog-loading">Loading wishlist...</p>
      ) : items.length === 0 ? (
        <div className="wishlist-empty-state" id="wishlist-empty">
          <p>Your reading wishlist is empty.</p>
          <Link to="/" className="action-btn-primary" style={{ display: 'inline-flex', textDecoration: 'none' }}>
            Browse Catalog
          </Link>
        </div>
      ) : (
        <ul id="wishlist-list" className="wishlist-list" aria-label="Reading Wishlist">
          {items.map((item, index) => {
            const isDragging = draggedId === item.id;
            const isDragOver = dragOverId === item.id;

            return (
              <li
                key={item.id}
                id={`wishlist-item-${item.id}`}
                data-book-id={item.id}
                data-priority={item.priority}
                draggable={!isAnyBusy}
                onDragStart={(e) => handleDragStart(e, item.id)}
                onDragEnter={(e) => handleDragEnter(e, item.id)}
                onDragOver={(e) => handleDragOver(e, item.id)}
                onDragLeave={(e) => handleDragLeave(e, item.id)}
                onDrop={(e) => handleDrop(e, item.id)}
                onDragEnd={handleDragEnd}
                className={`wishlist-item${isDragging ? ' is-dragging' : ''}${isDragOver ? ' is-drag-over' : ''}`}
              >
                <span className="wishlist-drag-handle" aria-hidden="true" title="Drag to reorder">
                  ⋮⋮
                </span>
                <span className="wishlist-priority-badge" id={`wishlist-priority-${item.id}`}>
                  #{item.priority}
                </span>
                <img src={item.image} alt={item.title} className="wishlist-cover" />
                <div className="wishlist-item-info">
                  <h3 className="wishlist-item-title">
                    <Link to={`/books/${item.id}`}>{item.title}</Link>
                  </h3>
                  <p className="wishlist-item-author">{item.author}</p>
                  <p className="wishlist-item-price">${item.price.toFixed(2)}</p>
                </div>

                <div className="wishlist-reorder-controls">
                  <button
                    type="button"
                    id={`wishlist-move-up-${item.id}`}
                    className="wishlist-reorder-btn"
                    aria-label={`Move ${item.title} up`}
                    disabled={index === 0 || isAnyBusy}
                    onClick={() => void moveItem(item.id, 'up')}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    id={`wishlist-move-down-${item.id}`}
                    className="wishlist-reorder-btn"
                    aria-label={`Move ${item.title} down`}
                    disabled={index === items.length - 1 || isAnyBusy}
                    onClick={() => void moveItem(item.id, 'down')}
                  >
                    ↓
                  </button>
                </div>

                <div className="wishlist-item-actions">
                  <button
                    type="button"
                    id={`wishlist-move-to-cart-${item.id}`}
                    className="action-btn-primary"
                    aria-label={`Move ${item.title} to cart`}
                    disabled={isAnyBusy}
                    onClick={() => void moveToCart(item.id)}
                  >
                    {busyBookId === item.id ? 'Moving...' : 'Move to Cart'}
                  </button>
                  <button
                    type="button"
                    id={`wishlist-remove-${item.id}`}
                    className="wishlist-remove-btn"
                    aria-label={`Remove ${item.title} from wishlist`}
                    disabled={isAnyBusy}
                    onClick={() => void removeItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
