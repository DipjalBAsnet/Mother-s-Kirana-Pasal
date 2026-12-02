const Product = require('../models/Product');
const StockMovement = require('../models/StockMovement');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isNonNegativeNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * GET /api/products
 * Lists all products for the authenticated shop, with optional ?search= filter.
 */
const getProducts = async (req, res, next) => {
  try {
    const filter = { shopId: req.user.shopId };
    const search = req.query.search ? req.query.search.trim() : '';

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { barcode: regex }, { category: regex }];
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/products/barcode/:barcode
 * Exact barcode lookup scoped to the authenticated shop.
 */
const getProductByBarcode = async (req, res, next) => {
  try {
    const barcode = req.params.barcode ? req.params.barcode.trim() : '';
    if (!barcode) {
      res.status(400);
      throw new Error('Barcode is required');
    }

    const product = await Product.findOne({
      shopId: req.user.shopId,
      barcode,
    });

    if (!product) {
      res.status(404);
      throw new Error(`No product found with barcode "${barcode}"`);
    }

    res.json(product);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/products
 * Creates a new product. If opening stock > 0, logs an initial RECEIVE StockMovement
 * so all stock is accounted for from the start.
 */
const createProduct = async (req, res, next) => {
  try {
    const {
      name,
      barcode,
      category,
      buyingPrice,
      sellingPrice,
      currentStock = 0,
      lowStockThreshold = 5,
    } = req.body;

    if (!name || !name.trim() || !barcode || !barcode.trim()) {
      res.status(400);
      throw new Error('Product name and barcode are required');
    }

    const parsedBuying = Number(buyingPrice);
    const parsedSelling = Number(sellingPrice);
    const parsedStock = Number(currentStock);
    const parsedThreshold = Number(lowStockThreshold);

    if (!isNonNegativeNumber(parsedBuying) || !isNonNegativeNumber(parsedSelling)) {
      res.status(400);
      throw new Error('Buying price and selling price must be non-negative numbers');
    }

    if (!isNonNegativeNumber(parsedStock) || !isNonNegativeNumber(parsedThreshold)) {
      res.status(400);
      throw new Error('Initial stock and low stock threshold must be non-negative numbers');
    }

    const product = await Product.create({
      name: name.trim(),
      barcode: barcode.trim(),
      category: category && category.trim() ? category.trim() : 'General',
      buyingPrice: parsedBuying,
      sellingPrice: parsedSelling,
      currentStock: parsedStock,
      lowStockThreshold: parsedThreshold,
      shopId: req.user.shopId,
    });

    if (parsedStock > 0) {
      await StockMovement.create({
        productId: product._id,
        type: 'RECEIVE',
        quantity: parsedStock,
        note: 'Opening stock on product creation',
        shopId: req.user.shopId,
      });
    }

    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/products/:id
 * Updates product metadata. Disallows direct currentStock edits so stock
 * can only change through StockMovement records.
 */
const updateProduct = async (req, res, next) => {
  try {
    if (req.body.currentStock !== undefined) {
      res.status(400);
      throw new Error('currentStock cannot be edited directly; use stock movements');
    }

    const product = await Product.findOne({
      _id: req.params.id,
      shopId: req.user.shopId,
    });

    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }

    const { name, barcode, category, buyingPrice, sellingPrice, lowStockThreshold } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        res.status(400);
        throw new Error('Product name cannot be empty');
      }
      product.name = String(name).trim();
    }

    if (barcode !== undefined) {
      if (!String(barcode).trim()) {
        res.status(400);
        throw new Error('Barcode cannot be empty');
      }
      product.barcode = String(barcode).trim();
    }

    if (category !== undefined) {
      product.category = String(category).trim() || 'General';
    }

    if (buyingPrice !== undefined) {
      const parsed = Number(buyingPrice);
      if (!isNonNegativeNumber(parsed)) {
        res.status(400);
        throw new Error('Buying price must be a non-negative number');
      }
      product.buyingPrice = parsed;
    }

    if (sellingPrice !== undefined) {
      const parsed = Number(sellingPrice);
      if (!isNonNegativeNumber(parsed)) {
        res.status(400);
        throw new Error('Selling price must be a non-negative number');
      }
      product.sellingPrice = parsed;
    }

    if (lowStockThreshold !== undefined) {
      const parsed = Number(lowStockThreshold);
      if (!isNonNegativeNumber(parsed)) {
        res.status(400);
        throw new Error('Low stock threshold must be a non-negative number');
      }
      product.lowStockThreshold = parsed;
    }

    const updated = await product.save();
    res.json(updated);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/products/:id
 * Deletes a product belonging to the authenticated shop.
 */
const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findOneAndDelete({
      _id: req.params.id,
      shopId: req.user.shopId,
    });

    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }

    res.json({ message: 'Product deleted', id: product._id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductByBarcode,
  createProduct,
  updateProduct,
  deleteProduct,
};
