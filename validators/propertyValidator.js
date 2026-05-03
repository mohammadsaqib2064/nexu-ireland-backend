const Joi = require('joi');

const splitImageValues = (value) => {
  if (Array.isArray(value)) {
    return value.flatMap(splitImageValues);
  }
  if (typeof value !== 'string') {
    return [];
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return [];
  }

  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      const parsed = JSON.parse(trimmed);
      return splitImageValues(parsed);
    } catch (error) {
      return [trimmed];
    }
  }

  if (trimmed.includes(',')) {
    return trimmed.split(',').map((entry) => entry.trim()).filter(Boolean);
  }

  return [trimmed];
};

const isHttpImageUrl = (value) => {
  if (typeof value !== 'string') {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (error) {
    return false;
  }
};

const normalizeImageFields = (body = {}) => {
  const nextBody = { ...body };
  const hasExistingImagesField = Object.prototype.hasOwnProperty.call(nextBody, 'existingImages');
  const hasDeletedImagesField = Object.prototype.hasOwnProperty.call(nextBody, 'deletedImages')
    || Object.prototype.hasOwnProperty.call(nextBody, 'removedImages');

  const toImageArray = splitImageValues(nextBody.images);
  const toExistingImageArray = splitImageValues(nextBody.existingImages);
  const toDeletedImageArray = splitImageValues(nextBody.deletedImages || nextBody.removedImages);

  const filteredImages = toImageArray
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => isHttpImageUrl(value));

  if (filteredImages.length === 0) {
    delete nextBody.images;
  } else {
    nextBody.images = filteredImages;
  }

  const filteredExistingImages = toExistingImageArray
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => isHttpImageUrl(value));

  if (filteredExistingImages.length === 0) {
    if (hasExistingImagesField) {
      nextBody.existingImages = [];
    } else {
      delete nextBody.existingImages;
    }
  } else {
    nextBody.existingImages = filteredExistingImages;
  }

  const filteredDeletedImages = toDeletedImageArray
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => isHttpImageUrl(value));

  if (filteredDeletedImages.length === 0) {
    if (hasDeletedImagesField) {
      nextBody.deletedImages = [];
    } else {
      delete nextBody.deletedImages;
    }
  } else {
    nextBody.deletedImages = filteredDeletedImages;
  }
  delete nextBody.removedImages;

  if (typeof nextBody.image === 'string') {
    const trimmedImage = nextBody.image.trim();
    if (!trimmedImage || !isHttpImageUrl(trimmedImage)) {
      delete nextBody.image;
    } else {
      nextBody.image = trimmedImage;
    }
  }

  return nextBody;
};

const propertySchema = Joi.object({
  title: Joi.string().trim().min(3).max(200).required()
    .messages({
      'string.empty': 'Title is required',
      'string.min': 'Title must be at least 3 characters',
      'string.max': 'Title must not exceed 200 characters',
    }),
  type: Joi.string().valid('Apartment', 'Semi-Detached', 'Townhouse').required()
    .messages({
      'any.only': 'Type must be Apartment, Semi-Detached, or Townhouse',
    }),
  price: Joi.number().integer().min(0).max(999999999).required()
    .messages({
      'number.base': 'Price must be a valid number',
      'number.min': 'Price cannot be negative',
      'number.max': 'Price exceeds maximum allowed value',
    }),
  location: Joi.string().trim().min(2).max(100).required()
    .messages({
      'string.empty': 'Location is required',
      'string.min': 'Location must be at least 2 characters',
    }),
  bedrooms: Joi.number().integer().min(0).max(50).required()
    .messages({
      'number.base': 'Bedrooms must be a valid number',
      'number.min': 'Bedrooms cannot be negative',
    }),
  bathrooms: Joi.number().integer().min(0).max(50).required()
    .messages({
      'number.base': 'Bathrooms must be a valid number',
      'number.min': 'Bathrooms cannot be negative',
    }),
  area: Joi.number().integer().min(0).max(999999).required()
    .messages({
      'number.base': 'Area must be a valid number',
      'number.min': 'Area cannot be negative',
    }),
  images: Joi.array().items(
    Joi.string().custom((value, helpers) => (
      isHttpImageUrl(value) ? value : helpers.error('string.uri')
    ))
  ).default([]),
  existingImages: Joi.array().items(
    Joi.string().custom((value, helpers) => (
      isHttpImageUrl(value) ? value : helpers.error('string.uri')
    ))
  ).default([]),
  deletedImages: Joi.array().items(
    Joi.string().custom((value, helpers) => (
      isHttpImageUrl(value) ? value : helpers.error('string.uri')
    ))
  ).default([]),
  image: Joi.string().allow(null, '')
    .custom((value, helpers) => {
      if (value === null || value === '') {
        return value;
      }
      return isHttpImageUrl(value) ? value : helpers.error('string.uri');
    })
    .messages({
      'string.uri': 'Image must be a valid URL',
      'string.empty': 'Image URL is required',
    }),
  featured: Joi.boolean().default(false),
  description: Joi.string().trim().min(10).max(5000).required()
    .messages({
      'string.empty': 'Description is required',
      'string.min': 'Description must be at least 10 characters',
      'string.max': 'Description must not exceed 5000 characters',
    }),
});

const validateProperty = (req, res, next) => {
  const normalizedBody = normalizeImageFields(req.body);
  const { error, value } = propertySchema.validate(normalizedBody, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    console.error('[Validation] Property payload rejected:', {
      method: req.method,
      path: req.originalUrl,
      body: req.body,
      errors: error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      })),
    });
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

module.exports = validateProperty;
