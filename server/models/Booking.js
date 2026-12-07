const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  userName: {
    type: String,
    required: true
  },
  userEmail: {
    type: String,
    required: true
  },
  userRoll: {
    type: String,
    required: true
  },
  userDept: {
    type: String,
    default: 'Computer Applications'
  },
  userPhone: {
    type: String,
    default: ''
  },
  passCode: {
    type: String,
    required: true,
    unique: true
  },
  checkedIn: {
    type: Boolean,
    default: false
  },
  bookedAt: {
    type: Date,
    default: Date.now
  }
});

// Ensure a user cannot book the same event twice
bookingSchema.index({ event: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Booking', bookingSchema);
