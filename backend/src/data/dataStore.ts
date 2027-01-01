import type { Book, PaginatedBooks, Order, WishlistItem } from '@buggybooks/types';
import { storage } from './storage';
import { BadRequestError } from '../errors/app-error';

export type { Book, PaginatedBooks, Order, WishlistItem };

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface AppData {
  books: Book[];
  cart: Record<string, Book[]>;
  orders: Record<string, Order[]>;
  wishlists?: Record<string, WishlistItem[]>;
}

class DataStore {
  private readonly defaultBooks: Book[] = [
    { id: '1', title: 'The Great Buggy Gatsby', author: 'F. Scott Fitzgerald', price: 10.99, genre: 'Classic', description: 'A story of wealth, obsession, and bugs in the Jazz Age.', image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '2', title: 'To Kill a Mockingbird Exception', author: 'Harper Lee', price: 15.50, genre: 'Classic', description: 'A coming-of-age tale with unhandled exceptions.', image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '3', title: '1984 Bugs', author: 'George Orwell', price: 12.00, genre: 'Dystopian', description: 'Big Bug is watching your code.', image: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '4', title: 'Pride and Prejudice and Performance Issues', author: 'Jane Austen', price: 9.99, genre: 'Classic', description: 'A tale of love, society, and slow query performance.', image: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '5', title: 'The Null and the Furious', author: 'Cormac McCarthy', price: 13.99, genre: 'Thriller', description: 'Null pointer exceptions wreak havoc on the open road.', image: 'https://images.unsplash.com/photo-1476275466078-4007374efbbe?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '6', title: 'Harry Potter and the Goblet of Fire Events', author: 'J.K. Rowling', price: 19.99, genre: 'Fantasy', description: 'Asynchronous magic tournaments and event loop chaos.', image: 'https://images.unsplash.com/photo-1589998059171-988d887df646?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '7', title: 'The Hitchhiker\'s Guide to the API', author: 'Douglas Adams', price: 11.50, genre: 'Sci-Fi', description: 'The answer to life, the universe, and REST endpoints is 42.', image: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '8', title: 'Moby Stack Overflow', author: 'Herman Melville', price: 8.99, genre: 'Classic', description: 'Captain Ahab\'s obsessive pursuit of the white stack trace.', image: 'https://images.unsplash.com/photo-1623018035782-b269248df916?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '9', title: 'War and Parse', author: 'Leo Tolstoy', price: 17.99, genre: 'Classic', description: 'An epic battle between JSON and XML parsers.', image: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '10', title: 'Crime and Refactoring', author: 'Fyodor Dostoevsky', price: 14.50, genre: 'Thriller', description: 'A developer\'s guilt-ridden journey of merging to production.', image: 'https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '11', title: 'Brave New Debug World', author: 'Aldous Huxley', price: 11.99, genre: 'Dystopian', description: 'A world where logging is banned and breakpoints are illegal.', image: 'https://images.unsplash.com/photo-1614332287897-cdc485fa562d?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '12', title: 'Of Memory and Men', author: 'John Steinbeck', price: 9.50, genre: 'Classic', description: 'Two developers dream of the perfect memory allocation scheme.', image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '13', title: 'Fahrenheit 500: Internal Server Error', author: 'Ray Bradbury', price: 12.99, genre: 'Dystopian', description: 'A society that burns documentation.', image: 'https://images.unsplash.com/photo-1541963463532-d68292c34b19?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '14', title: 'The Catcher in the Deploy', author: 'J.D. Salinger', price: 10.00, genre: 'Classic', description: 'Holden catches failed deployments before they hit production.', image: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
    { id: '15', title: 'Don Quixote de la Repository', author: 'Miguel de Cervantes', price: 16.99, genre: 'Classic', description: 'A delusional developer tilts at windmill microservices.', image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?q=80&w=600&auto=format&fit=crop', stock: 10, version: 1 },
  ];

  private getDefaultData(): AppData {
    return {
      books: this.defaultBooks.map((book) => ({ ...book })),
      cart: {},
      orders: {},
      wishlists: {}
    };
  }

  private getData(): AppData {
    const saved = storage.get('dataStore');
    if (saved) return saved;
    const initial = this.getDefaultData();
    storage.set('dataStore', initial);
    return initial;
  }

  private save(data: AppData) {
    storage.set('dataStore', data);
  }

  public getBooks(): Book[] {
    return this.getData().books;
  }

  public getBooksPaginated(query: string, page: number, limit: number): PaginatedBooks {
    const data = this.getData();
    let filtered = data.books;

    if (query) {
      const q = query.toLowerCase();
      filtered = filtered.filter(b =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.genre && b.genre.toLowerCase().includes(q))
      );
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const books = filtered.slice(start, start + limit);

    return { books, total, page, totalPages, limit };
  }

  public getBookById(id: string): Book | undefined {
    return this.getData().books.find(b => b.id === id);
  }

  public getCart(username: string): Book[] {
    return this.getData().cart[username] || [];
  }

  public addToCart(username: string, book: Book): void {
    const data = this.getData();
    if (!data.cart[username]) data.cart[username] = [];
    data.cart[username].push(book);
    this.save(data);
  }

  public removeFromCart(username: string, bookId: string): boolean {
    const data = this.getData();
    if (!data.cart[username]) return false;
    const index = data.cart[username].findIndex(b => b.id === bookId);
    if (index === -1) return false;
    data.cart[username].splice(index, 1);
    this.save(data);
    return true;
  }

  public clearCart(username: string): void {
    const data = this.getData();
    data.cart[username] = [];
    this.save(data);
  }

  public getOrders(username: string): Order[] {
    return this.getData().orders[username] || [];
  }

  public addOrder(username: string, order: Order): void {
    const data = this.getData();
    if (!data.orders[username]) data.orders[username] = [];
    data.orders[username].push(order);
    this.save(data);
  }

  public setStock(id: string, stock: number): Book | undefined {
    const data = this.getData();
    const book = data.books.find(b => b.id === id);
    if (!book) return undefined;
    book.stock = stock;
    book.version = (book.version ?? 1) + 1;
    this.save(data);
    return book;
  }

  public decrementStockOptimistic(
    id: string,
    quantity = 1,
    expectedVersion?: number
  ): { success: boolean; currentStock: number; reason?: string } {
    const data = this.getData();
    const book = data.books.find(b => b.id === id);
    if (!book) {
      return { success: false, currentStock: 0, reason: 'Book not found' };
    }

    const currentStock = book.stock ?? 10;
    const currentVersion = book.version ?? 1;

    if (expectedVersion !== undefined && currentVersion !== expectedVersion) {
      return {
        success: false,
        currentStock,
        reason: `Optimistic lock conflict: version mismatch (expected ${expectedVersion}, found ${currentVersion})`
      };
    }

    if (currentStock < quantity) {
      return {
        success: false,
        currentStock,
        reason: `Insufficient inventory: requested ${quantity}, available ${currentStock}`
      };
    }

    book.stock = currentStock - quantity;
    book.version = currentVersion + 1;
    this.save(data);

    return { success: true, currentStock: book.stock };
  }

  private isSafeUsername(username: string): boolean {
    return typeof username === 'string' && username.length > 0 && !UNSAFE_KEYS.has(username);
  }

  private getWishlistsMap(data: AppData): Record<string, WishlistItem[]> {
    if (!data.wishlists) {
      data.wishlists = {};
    }
    return data.wishlists;
  }

  private readUserWishlist(data: AppData, username: string): WishlistItem[] {
    if (!this.isSafeUsername(username)) return [];
    const wishlists = this.getWishlistsMap(data);
    if (!Object.prototype.hasOwnProperty.call(wishlists, username)) return [];
    return wishlists[username] || [];
  }

  private writeUserWishlist(data: AppData, username: string, items: WishlistItem[]): WishlistItem[] {
    if (!this.isSafeUsername(username)) {
      throw new BadRequestError('Bad Request: Invalid username');
    }
    const normalized = items.map((item, idx) => ({ ...item, priority: idx + 1 }));
    const wishlists = this.getWishlistsMap(data);
    Object.defineProperty(wishlists, username, {
      value: normalized,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    this.save(data);
    return normalized.map((item) => ({ ...item }));
  }

  public getWishlist(username: string): WishlistItem[] {
    const data = this.getData();
    return this.readUserWishlist(data, username).map((item, idx) => ({
      ...item,
      priority: idx + 1,
    }));
  }

  public addToWishlist(username: string, book: Book): { items: WishlistItem[]; added: boolean } {
    const data = this.getData();
    const existing = this.readUserWishlist(data, username);
    if (existing.some((item) => item.id === book.id)) {
      return {
        items: existing.map((item, idx) => ({ ...item, priority: idx + 1 })),
        added: false,
      };
    }

    const newItem: WishlistItem = {
      id: book.id,
      title: book.title,
      author: book.author,
      price: book.price,
      image: book.image,
      genre: book.genre,
      priority: existing.length + 1,
      addedAt: new Date().toISOString(),
    };

    const items = this.writeUserWishlist(data, username, [...existing, newItem]);
    return { items, added: true };
  }

  public reorderWishlist(username: string, bookIds: string[]): WishlistItem[] | null {
    const data = this.getData();
    const existing = this.readUserWishlist(data, username);
    if (bookIds.length !== existing.length) return null;

    const byId = new Map(existing.map((item) => [item.id, item]));
    const seen = new Set<string>();
    const reordered: WishlistItem[] = [];

    for (const id of bookIds) {
      if (seen.has(id)) return null;
      const item = byId.get(id);
      if (!item) return null;
      seen.add(id);
      reordered.push(item);
    }

    return this.writeUserWishlist(data, username, reordered);
  }

  public removeFromWishlist(username: string, bookId: string): WishlistItem[] | null {
    const data = this.getData();
    const existing = this.readUserWishlist(data, username);
    const filtered = existing.filter((item) => item.id !== bookId);
    if (filtered.length === existing.length) return null;
    return this.writeUserWishlist(data, username, filtered);
  }

  public moveWishlistItemToCart(username: string, book: Book): { wishlist: WishlistItem[]; cart: Book[] } | null {
    if (!this.isSafeUsername(username)) {
      throw new BadRequestError('Bad Request: Invalid username');
    }
    const data = this.getData();
    const existing = this.readUserWishlist(data, username);
    const filtered = existing.filter((item) => item.id !== book.id);
    if (filtered.length === existing.length) return null;

    const normalizedWishlist = filtered.map((item, idx) => ({ ...item, priority: idx + 1 }));
    const wishlists = this.getWishlistsMap(data);
    Object.defineProperty(wishlists, username, {
      value: normalizedWishlist,
      writable: true,
      enumerable: true,
      configurable: true,
    });

    if (!Object.prototype.hasOwnProperty.call(data.cart, username)) {
      Object.defineProperty(data.cart, username, {
        value: [],
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    data.cart[username].push(book);
    this.save(data);

    return {
      wishlist: normalizedWishlist.map((item) => ({ ...item })),
      cart: data.cart[username].map((item) => ({ ...item })),
    };
  }

  public clearWishlist(username: string): void {
    const data = this.getData();
    this.writeUserWishlist(data, username, []);
  }

  public resetData(): void {
    const fresh = this.getDefaultData();
    this.save(fresh);
  }
}

export const dataStore = new DataStore();
