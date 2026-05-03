const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
  },
  propertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property',
    default: null,
  },
  propertyTitle: {
    type: String,
    trim: true,
    default: 'General Inquiry',
  },
  preferredDate: {
    type: Date,
    default: null,
  },
  preferredTime: {
    type: String,
    enum: ['Morning', 'Afternoon', 'Evening'],
    default: null,
  },
  inquiryType: {
    type: String,
    enum: ['viewing', 'general'],
    default: 'viewing',
  },
  status: {
    type: String,
    enum: ['new', 'contacted', 'resolved'],
    default: 'new',
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Inquiry', inquirySchema);
