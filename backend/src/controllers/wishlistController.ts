import { Request, Response } from 'express';
import { z } from 'zod';
import { wishlistService } from '../services/wishlist.service';
import { UnauthorizedError } from '../errors/app-error';

const addWishlistSchema = z.object({
  bookId: z.string().min(1, 'bookId is required'),
}).strict();

const reorderWishlistSchema = z.object({
  bookIds: z.array(z.string().min(1, 'bookId must be non-empty')).max(1000, 'Too many wishlist items'),
}).strict();

function requireUsername(req: Request): string {
  const username = req.user?.username;
  if (!username) {
    throw new UnauthorizedError('Unauthorized: Token required');
  }
  return username;
}

export const getWishlist = (req: Request, res: Response) => {
  const username = requireUsername(req);
  res.json(wishlistService.getWishlist(username));
};

export const addToWishlist = (req: Request, res: Response) => {
  const username = requireUsername(req);
  const { bookId } = addWishlistSchema.parse(req.body);
  const result = wishlistService.addToWishlist(username, bookId);
  res.status(result.added ? 201 : 200).json(result);
};

export const reorderWishlist = (req: Request, res: Response) => {
  const username = requireUsername(req);
  const { bookIds } = reorderWishlistSchema.parse(req.body);
  const items = wishlistService.reorderWishlist(username, bookIds);
  res.json({ items });
};

export const removeFromWishlist = (req: Request, res: Response) => {
  const username = requireUsername(req);
  const { bookId } = req.params;
  const items = wishlistService.removeFromWishlist(username, bookId);
  res.json({ items });
};

export const clearWishlist = (req: Request, res: Response) => {
  const username = requireUsername(req);
  wishlistService.clearWishlist(username);
  res.json({ success: true, items: [] });
};

export const moveToCart = (req: Request, res: Response) => {
  const username = requireUsername(req);
  const { bookId } = req.params;
  const result = wishlistService.moveToCart(username, bookId);
  res.json(result);
};
