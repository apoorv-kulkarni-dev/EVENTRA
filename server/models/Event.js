const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    enum: ['Tech', 'Workshop', 'Seminar', 'Cultural', 'Sports', 'Art', 'Business', 'General'],
    default: 'Tech'
  },
  date: {
    type: String,
    required: true
  },
  time: {
    type: String,
    default: '10:00 AM – 05:00 PM IST'
  },
  venue: {
    type: String,
    default: 'ZEAL Zibacar — Central Auditorium'
  },
  price: {
    type: Number,
    default: 0
  },
  capacity: {
    type: Number,
    default: 150
  },
  image: {
    type: String,
    default: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&auto=format&fit=crop&q=80'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Event', eventSchema);
