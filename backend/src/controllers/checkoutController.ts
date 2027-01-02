import { Request, Response } from 'express';
import { checkoutService } from '../services/checkout.service';
import { BadRequestError } from '../errors/app-error';
import { logger } from '../utils/logger';
import {
  formatOrderReceiptCsv,
  formatOrderReceiptPdf,
  sanitizeReceiptFilenameId,
} from '../utils/receiptFormatter';

export const processCheckout = async (req: Request, res: Response) => {
  const username = req.user?.username || 'anonymous';
  const result = await checkoutService.processCheckout(username, req.body);
  res.json({ success: true, message: 'Order processed successfully', orderId: result.orderId });
};

export const getOrders = (req: Request, res: Response) => {
  const username = req.user?.username || 'anonymous';
  const orders = checkoutService.getOrders(username);
  res.json(orders);
};

export const getOrderById = (req: Request, res: Response) => {
  const username = req.user?.username || 'anonymous';
  const order = checkoutService.getOrderById(username, String(req.params.id));
  res.json(order);
};

export const downloadOrderReceipt = (req: Request, res: Response) => {
  const username = req.user?.username || 'anonymous';
  if (req.query.format !== undefined && typeof req.query.format !== 'string') {
    throw new BadRequestError('Bad Request: format must be csv or pdf');
  }
  const rawFormat = req.query.format === undefined ? 'pdf' : req.query.format.trim().toLowerCase();

  if (rawFormat !== 'csv' && rawFormat !== 'pdf') {
    throw new BadRequestError('Bad Request: format must be csv or pdf');
  }

  const order = checkoutService.getOrderById(username, String(req.params.id));
  const safeId = sanitizeReceiptFilenameId(order.id);
  const filename = `buggybooks-receipt-${safeId}.${rawFormat}`;

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  logger.info(`Order receipt downloaded: ${order.id} (${rawFormat})`, {
    username,
    orderId: order.id,
    format: rawFormat,
  });

  if (rawFormat === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.status(200).send(formatOrderReceiptCsv(order));
    return;
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.status(200).send(formatOrderReceiptPdf(order));
};
