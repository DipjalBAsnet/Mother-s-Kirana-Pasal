const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['RECEIVE', 'SALE', 'ADJUSTMENT'],
      required: true,
    },
    // Positive for RECEIVE, negative for SALE, positive or negative for ADJUSTMENT
    quantity: {
      type: Number,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      default: null,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

module.exports = mongoose.model('StockMovement', stockMovementSchema);
