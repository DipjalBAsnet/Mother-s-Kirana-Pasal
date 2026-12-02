const mongoose = require('mongoose');
const Product = require('../models/Product');
const Sale = require('../models/Sale');
const StockMovement = require('../models/StockMovement');

const createHttpError = (statusCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

/**
 * POST /api/sales
 * Atomically checks/reduces product stock, saves a Sale record (with selling & cost prices),
 * and logs a SALE StockMovement linked to saleId inside a MongoDB transaction.
 */
const createSale = async (req, res, next) => {
  const { items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400);
    return next(new Error('Cart is empty. Add at least one item to checkout.'));
  }

  // Validate and merge any duplicate productIds in the request
  const consolidated = new Map();
  for (const rawItem of items) {
    const { productId, quantity } = rawItem || {};
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      res.status(400);
      return next(new Error('Invalid productId in sale items'));
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      res.status(400);
      return next(new Error('Quantity must be a positive whole number'));
    }

    const key = String(productId);
    consolidated.set(key, (consolidated.get(key) || 0) + parsedQty);
  }

  const session = await mongoose.startSession();
  let createdSale = null;

  try {
    await session.withTransaction(async () => {
      const saleItems = [];
      let totalAmount = 0;

      for (const [productId, quantity] of consolidated.entries()) {
        // Atomically verify enough stock exists and decrement it in one operation
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: productId,
            shopId: req.user.shopId,
            currentStock: { $gte: quantity },
          },
          { $inc: { currentStock: -quantity } },
          { session, new: true }
        );

        if (!updatedProduct) {
          const existing = await Product.findOne({
            _id: productId,
            shopId: req.user.shopId,
          }).session(session);

          if (!existing) {
            throw createHttpError(404, 'One of the products in your cart no longer exists');
          }

          throw createHttpError(
            400,
            `Insufficient stock for "${existing.name}" (available: ${existing.currentStock}, requested: ${quantity})`
          );
        }

        saleItems.push({
          productId: updatedProduct._id,
          name: updatedProduct.name,
          quantity,
          price: updatedProduct.sellingPrice,
          costPrice: updatedProduct.buyingPrice,
        });

        totalAmount += updatedProduct.sellingPrice * quantity;
      }

      const [sale] = await Sale.create(
        [
          {
            items: saleItems,
            totalAmount: Number(totalAmount.toFixed(2)),
            shopId: req.user.shopId,
          },
        ],
        { session }
      );

      const movements = saleItems.map((item) => ({
        productId: item.productId,
        type: 'SALE',
        quantity: -item.quantity,
        note: 'POS Sale',
        saleId: sale._id,
        shopId: req.user.shopId,
      }));

      await StockMovement.insertMany(movements, { session });
      createdSale = sale;
    });

    res.status(201).json(createdSale);
  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }
    next(error);
  } finally {
    await session.endSession();
  }
};

/**
 * GET /api/sales
 * Lists recent sales for the authenticated shop.
 */
const getSales = async (req, res, next) => {
  try {
    const sales = await Sale.find({ shopId: req.user.shopId })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(sales);
  } catch (error) {
    next(error);
  }
};

module.exports = { createSale, getSales };
