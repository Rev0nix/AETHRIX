const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = normalizeEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : undefined;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please provide name, email, and password');
  }

  if (password.length < 8) {
    res.status(400);
    throw new Error('Password must be at least 8 characters');
  }

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error('An account with this email already exists');
  }

  const user = await User.create({ name, email, password, phone });

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      addresses: user.addresses,
      token: generateToken(user._id, user.role),
    },
  });
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const loginUser = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  if (!user.isActive) {
    res.status(403);
    throw new Error('This account has been deactivated');
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      addresses: user.addresses,
      token: generateToken(user._id, user.role),
    },
  });
});

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('wishlist', 'name price images slug');
  res.json({ success: true, data: user });
});

// @desc    Update profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (typeof req.body.name === 'string') {
    const trimmedName = req.body.name.trim();
    if (!trimmedName) {
      res.status(400);
      throw new Error('Name cannot be empty');
    }
    user.name = trimmedName;
  }

  if (typeof req.body.phone === 'string') {
    user.phone = req.body.phone.trim();
  }

  if (typeof req.body.avatar === 'string') {
    const trimmedAvatar = req.body.avatar.trim();
    if (trimmedAvatar && !/^https?:\/\//i.test(trimmedAvatar)) {
      res.status(400);
      throw new Error('Avatar must be a valid HTTP(S) URL');
    }
    user.avatar = trimmedAvatar;
  }

  if (typeof req.body.password === 'string' && req.body.password.length > 0) {
    if (req.body.password.length < 8) {
      res.status(400);
      throw new Error('Password must be at least 8 characters');
    }
    user.password = req.body.password;
  }

  const updated = await user.save();

  res.json({
    success: true,
    data: {
      _id: updated._id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      avatar: updated.avatar,
      role: updated.role,
      addresses: updated.addresses,
    },
  });
});

// @desc    Add shipping address
// @route   POST /api/auth/address
// @access  Private
const addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const address = {
    label: typeof req.body.label === 'string' && req.body.label.trim() ? req.body.label.trim() : 'Home',
    fullName: typeof req.body.fullName === 'string' ? req.body.fullName.trim() : '',
    phone: typeof req.body.phone === 'string' ? req.body.phone.trim() : '',
    line1: typeof req.body.line1 === 'string' ? req.body.line1.trim() : '',
    line2: typeof req.body.line2 === 'string' ? req.body.line2.trim() : '',
    city: typeof req.body.city === 'string' ? req.body.city.trim() : '',
    state: typeof req.body.state === 'string' ? req.body.state.trim() : '',
    pincode: typeof req.body.pincode === 'string' ? req.body.pincode.trim() : '',
    country: typeof req.body.country === 'string' && req.body.country.trim() ? req.body.country.trim() : 'India',
    isDefault: Boolean(req.body.isDefault),
  };

  if (!address.fullName || !address.phone || !address.line1 || !address.city || !address.state || !address.pincode) {
    res.status(400);
    throw new Error('Please fill in all required address fields');
  }

  if (address.isDefault || user.addresses.length === 0) {
    address.isDefault = true;
    user.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }

  user.addresses.push(address);
  await user.save();
  res.status(201).json({ success: true, data: user.addresses });
});

// @desc    Delete shipping address
// @route   DELETE /api/auth/address/:addressId
// @access  Private
const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.addresses = user.addresses.filter((a) => a._id.toString() !== req.params.addressId);
  await user.save();
  res.json({ success: true, data: user.addresses });
});

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    res.status(400);
    throw new Error('Please provide an email address');
  }

  const user = await User.findOne({ email });
  if (!user) {
    res.status(404);
    throw new Error('No account found with that email');
  }

  const resetToken = crypto.randomBytes(20).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.resetPasswordExpire = Date.now() + 30 * 60 * 1000; // 30 min
  await user.save({ validateBeforeSave: false });

  const clientBase = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const resetUrl = `${clientBase}/reset-password/${resetToken}`;

  await sendEmail({
    to: user.email,
    subject: 'AETHRIX — Password Reset Request',
    html: `<p>You requested a password reset. Click <a href="${resetUrl}">here</a> to reset your password. This link expires in 30 minutes.</p>`,
  });

  res.json({ success: true, message: 'Password reset email sent' });
});

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:token
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (password.length < 8) {
    res.status(400);
    throw new Error('Password must be at least 8 characters');
  }

  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    res.status(400);
    throw new Error('Invalid or expired reset token');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  res.json({ success: true, message: 'Password reset successful' });
});

module.exports = {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  addAddress,
  deleteAddress,
  forgotPassword,
  resetPassword,
};
