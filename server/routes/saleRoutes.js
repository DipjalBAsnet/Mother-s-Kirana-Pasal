const express = require('express');
const { createSale, getSales } = require('../controllers/saleController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Every sale route requires a valid JWT and is scoped to req.user.shopId
router.use(protect);

router.get('/', getSales);
router.post('/', createSale);

module.exports = router;
