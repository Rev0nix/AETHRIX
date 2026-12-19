const asyncHandler = require('express-async-handler');
const Contact = require('../models/Contact');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createMessage = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const messageText = typeof req.body.message === 'string' ? req.body.message.trim() : '';

  if (!name || name.length > 120) {
    res.status(400);
    throw new Error('Please provide a valid name (max 120 characters)');
  }

  if (!email || !EMAIL_RE.test(email) || email.length > 160) {
    res.status(400);
    throw new Error('Please provide a valid email address');
  }

  if (!messageText || messageText.length < 5 || messageText.length > 3000) {
    res.status(400);
    throw new Error('Message must be between 5 and 3000 characters');
  }

  const message = await Contact.create({
    name,
    email,
    message: messageText,
  });

  res.status(201).json({
    success: true,
    data: message,
  });
});

const getMessages = asyncHandler(async (req, res) => {
  const messages = await Contact.find().sort('-createdAt').limit(200);

  res.json({
    success: true,
    data: messages,
  });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const message = await Contact.findById(req.params.id);

  if (!message) {
    res.status(404);
    throw new Error('Message not found');
  }

  await message.deleteOne();

  res.json({
    success: true,
    message: 'Deleted',
  });
});

module.exports = {
  createMessage,
  getMessages,
  deleteMessage,
};
