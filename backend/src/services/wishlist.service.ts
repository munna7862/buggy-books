import { dataStore } from '../data/dataStore';
import { logger } from '../utils/logger';
import { BadRequestError, NotFoundError } from '../errors/app-error';
import type { Book, WishlistItem } from '@buggybooks/types';

class WishlistService {
  public getWishlist(username: string): WishlistItem[] {
    return dataStore.getWishlist(username);
  }

  public addToWishlist(username: string, bookId: string): { items: WishlistItem[]; added: boolean } {
    const book = dataStore.getBookById(bookId);
    if (!book) {
      logger.warn(`Add to wishlist failed: Book ${bookId} not found`, { bookId, username });
      throw new NotFoundError('Not Found: Book does not exist');
    }

    const result = dataStore.addToWishlist(username, book);
    logger.info(
      result.added
        ? `Book ${bookId} ("${book.title}") added to wishlist for user ${username}`
        : `Book ${bookId} already present in wishlist for user ${username}`,
      { bookId, username, added: result.added },
    );
    return result;
  }

  public reorderWishlist(username: string, bookIds: string[]): WishlistItem[] {
    const updated = dataStore.reorderWishlist(username, bookIds);
    if (!updated) {
      logger.warn(`Reorder wishlist rejected: invalid bookIds permutation for user ${username}`, { username, bookIds });
      throw new BadRequestError('Bad Request: bookIds must contain every item in the wishlist exactly once');
    }

    logger.info(`Wishlist reordered for user ${username}`, { username, count: updated.length });
    return updated;
  }

  public removeFromWishlist(username: string, bookId: string): WishlistItem[] {
    const updated = dataStore.removeFromWishlist(username, bookId);
    if (!updated) {
      logger.warn(`Remove from wishlist failed: Book ${bookId} not in wishlist for user ${username}`, { bookId, username });
      throw new NotFoundError('Not Found: Book not in wishlist');
    }

    logger.info(`Book ${bookId} removed from wishlist for user ${username}`, { bookId, username });
    return updated;
  }

  public clearWishlist(username: string): void {
    dataStore.clearWishlist(username);
    logger.info(`Wishlist cleared for user ${username}`, { username });
  }

  public moveToCart(username: string, bookId: string): { wishlist: WishlistItem[]; cart: Book[] } {
    const book = dataStore.getBookById(bookId);
    if (!book) {
      logger.warn(`Move to cart failed: Book ${bookId} no longer exists`, { bookId, username });
      throw new NotFoundError('Not Found: Book does not exist');
    }

    const result = dataStore.moveWishlistItemToCart(username, book);
    if (!result) {
      logger.warn(`Move to cart failed: Book ${bookId} not in wishlist for user ${username}`, { bookId, username });
      throw new NotFoundError('Not Found: Book not in wishlist');
    }

    logger.info(`Book ${bookId} moved from wishlist to cart for user ${username}`, { bookId, username });
    return result;
  }
}

export const wishlistService = new WishlistService();
