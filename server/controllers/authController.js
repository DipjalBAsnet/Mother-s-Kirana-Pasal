const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Generates a signed JWT carrying both userId and shopId
 * so every authenticated request knows which shop's data to scope to.
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      shopId: user.shopId,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

/**
 * POST /api/auth/register
 * Registers a new shopkeeper and creates a fresh shopId for their store.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, shopName } = req.body;

    if (!name || !email || !password || !shopName) {
      res.status(400);
      throw new Error('Name, email, password, and shop name are required');
    }

    if (typeof password !== 'string' || password.length < 6) {
      res.status(400);
      throw new Error('Password must be at least 6 characters');
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      shopName: shopName.trim(),
    });

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        shopName: user.shopName,
        shopId: user.shopId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 * Authenticates a shopkeeper and returns a JWT.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400);
      throw new Error('Email and password are required');
    }

    // Explicitly include password because it has select: false on the schema
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        shopName: user.shopName,
        shopId: user.shopId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      shopName: user.shopName,
      shopId: user.shopId,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, getMe };
