const Inquiry = require('../models/Inquiry');
const Property = require('../models/Property');

const createInquiry = async (req, res, next) => {
  try {
    let propertyTitle = 'General Inquiry';
    // Save title snapshot so inquiry still makes sense if listing is removed later.
    if (req.validatedData.propertyId) {
      const property = await Property.findById(req.validatedData.propertyId).select('title');
      propertyTitle = property?.title || 'Listing Unavailable';
    }

    const inquiry = new Inquiry({
      ...req.validatedData,
      propertyTitle,
      preferredDate: req.validatedData.preferredDate || null,
      preferredTime: req.validatedData.preferredTime || null,
      inquiryType: req.validatedData.inquiryType || 'viewing',
    });
    await inquiry.save();

    res.status(201).json({ 
      success: true, 
      message: 'Inquiry submitted successfully',
      inquiry 
    });
  } catch (error) {
    next(error);
  }
};

const getAllInquiries = async (req, res, next) => {
  try {
    // Most recent first helps admins triage new leads quickly.
    const inquiries = await Inquiry.find()
      .populate('propertyId')
      .sort({ createdAt: -1 });
    res.json({ 
      success: true, 
      inquiries 
    });
  } catch (error) {
    next(error);
  }
};

const deleteInquiry = async (req, res, next) => {
  try {
    // Hard delete is fine here since these are admin-managed lead records.
    const inquiry = await Inquiry.findByIdAndDelete(req.params.id);
    if (!inquiry) {
      return res.status(404).json({
        success: false,
        message: 'Inquiry not found',
      });
    }

    return res.json({
      success: true,
      message: 'Inquiry deleted successfully',
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({
        success: false,
        message: 'Inquiry not found',
      });
    }
    next(error);
  }
};

module.exports = {
  createInquiry,
  getAllInquiries,
  deleteInquiry,
};
