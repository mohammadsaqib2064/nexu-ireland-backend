const Joi = require('joi');

const inquirySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required()
    .messages({
      'string.empty': 'Name is required',
      'string.min': 'Name must be at least 2 characters',
    }),
  email: Joi.string().email().trim().lowercase().required()
    .messages({
      'string.email': 'Please provide a valid email address',
      'string.empty': 'Email is required',
    }),
  phone: Joi.string().trim().min(10).max(20).pattern(/^[+]?[\d\s-()]+$/)
    .required()
    .messages({
      'string.empty': 'Phone number is required',
      'string.pattern.base': 'Please provide a valid phone number',
    }),
  message: Joi.string().trim().min(10).max(2000).required()
    .messages({
      'string.empty': 'Message is required',
      'string.min': 'Message must be at least 10 characters',
      'string.max': 'Message must not exceed 2000 characters',
    }),
  propertyId: Joi.string().hex().length(24).allow(null, '')
    .messages({
      'string.hex': 'Invalid property ID format',
    }),
  preferredDate: Joi.date().iso().allow(null).custom((value, helpers) => {
    if (!value) return value;
    const selectedDate = new Date(value);
    const today = new Date();
    selectedDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    if (selectedDate < today) {
      return helpers.error('date.min');
    }
    return value;
  })
    .messages({
      'date.base': 'Preferred date must be a valid date',
      'date.format': 'Preferred date must be in ISO format',
      'date.min': 'Preferred date cannot be in the past',
    }),
  preferredTime: Joi.string().valid('Morning', 'Afternoon', 'Evening').allow(null, '')
    .messages({
      'any.only': 'Preferred time must be Morning, Afternoon, or Evening',
    }),
  inquiryType: Joi.string().valid('viewing', 'general').default('viewing')
    .messages({
      'any.only': 'Invalid inquiry type',
    }),
});

const validateInquiry = (req, res, next) => {
  const { error, value } = inquirySchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
      })),
    });
  }

  req.validatedData = value;
  next();
};

module.exports = validateInquiry;
