const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['user', 'owner'],
    default: 'user'
  },
  roll: {
    type: String,
    trim: true,
    default: ''
  },
  dept: {
    type: String,
    trim: true,
    default: 'Computer Applications'
  },
  phone: {
    type: String,
    trim: true,
    default: ''
  },
  resetTokenHash: {
    type: String,
    default: null
  },
  resetTokenExpires: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', userSchema);
