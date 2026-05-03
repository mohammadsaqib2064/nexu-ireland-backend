const Property = require('../models/Property');
const { cloudinary } = require('../config/cloudinary');

const asImageArray = (value) => {
  if (Array.isArray(value)) {
    return value.flatMap(asImageArray);
  }
  if (typeof value !== 'string') {
    return [];
  }
  const trimmed = value.trim();
  return trimmed ? [trimmed] : [];
};

const parseJsonImageArray = (value) => {
  if (Array.isArray(value)) {
    return value.flatMap(parseJsonImageArray);
  }
  if (typeof value !== 'string') {
    return [];
  }

  const trimmed = value.trim();
  if (!trimmed) return [];

  try {
    // Frontend sends image arrays as JSON strings in multipart payloads.
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean);
  } catch (error) {
    return [];
  }
};

const mergeUniqueImages = (...imageGroups) => {
  const seen = new Set();
  const merged = [];

  imageGroups.flat().forEach((url) => {
    if (typeof url !== 'string') return;
    const trimmed = url.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    merged.push(trimmed);
  });

  return merged;
};

const extractCloudinaryPublicId = (imageUrl) => {
  if (typeof imageUrl !== 'string' || !imageUrl.trim()) {
    return null;
  }

  try {
    const parsed = new URL(imageUrl);
    if (!parsed.hostname.includes('res.cloudinary.com')) {
      return null;
    }

    const pathParts = parsed.pathname.split('/').filter(Boolean);
    const uploadIndex = pathParts.findIndex((part) => part === 'upload');
    if (uploadIndex === -1) {
      return null;
    }

    const afterUpload = pathParts.slice(uploadIndex + 1);
    if (afterUpload.length === 0) {
      return null;
    }

    const versionIndex = afterUpload.findIndex((part) => /^v\d+$/.test(part));
    const publicIdParts = versionIndex >= 0 ? afterUpload.slice(versionIndex + 1) : afterUpload.slice(-2);
    if (publicIdParts.length === 0) {
      return null;
    }

    const publicId = publicIdParts.join('/').replace(/\.[^/.]+$/, '');
    return publicId || null;
  } catch (error) {
    return null;
  }
};

const normalizePropertyImages = (propertyDoc) => {
  const property = propertyDoc.toObject ? propertyDoc.toObject() : propertyDoc;
  const fallbackImage = property.image ? [property.image] : [];
  return {
    ...property,
    images: Array.isArray(property.images) && property.images.length > 0 ? property.images : fallbackImage,
  };
};

const resolveFinalImagesArray = async ({
  mode,
  existingDbImages = [],
  existingImagesFromUI = [],
  deletedImages = [],
  uploadedImages = [],
}) => {
  // Keep one path for image merge/delete logic so create/update stay consistent.
  console.log(`[Cloudinary] Upload pipeline start (${mode})`, {
    uploadedCount: uploadedImages.length,
    deletedCount: deletedImages.length,
    retainedCount: existingImagesFromUI.length,
  });

  const deletedImageSet = new Set(deletedImages);
  const deletedExistingImages = existingDbImages.filter((url) => deletedImageSet.has(url));
  const retainedExistingImages = existingImagesFromUI.filter((url) => !deletedImageSet.has(url));
  const finalImagesArray = mergeUniqueImages(retainedExistingImages, uploadedImages);

  if (deletedExistingImages.length > 0) {
    await Promise.allSettled(
      deletedExistingImages
        .map(extractCloudinaryPublicId)
        .filter(Boolean)
        .map((publicId) => cloudinary.uploader.destroy(publicId, { invalidate: true, resource_type: 'image' }))
    );
  }

  console.log(`[Cloudinary] Upload pipeline complete (${mode})`, {
    finalCount: finalImagesArray.length,
  });

  return finalImagesArray;
};

const getAllProperties = async (req, res, next) => {
  try {
    const { type, minPrice, maxPrice } = req.query;
    
    let query = {};
    
    if (type) {
      query.type = type;
    }
    
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseInt(minPrice);
      if (maxPrice) query.price.$lte = parseInt(maxPrice);
    }

    const properties = await Property.find(query).sort({ featured: -1, createdAt: -1 });
    const normalizedProperties = properties.map(normalizePropertyImages);
    
    res.json({ 
      success: true, 
      properties: normalizedProperties 
    });
  } catch (error) {
    next(error);
  }
};

const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);
    
    if (!property) {
      return res.status(404).json({ 
        success: false,
        message: 'Property not found' 
      });
    }
    
    res.json({
      success: true, 
      property: normalizePropertyImages(property)
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({
        success: false,
        message: 'Property not found',
      });
    }
    next(error);
  }
};

const createProperty = async (req, res, next) => {
  try {
    console.log('[Controller] createProperty started');
    const uploadedImages = asImageArray((req.files || []).map((file) => file.path || file.secure_url || file.url));
    const bodyImages = asImageArray(req.validatedData.existingImages || req.validatedData.images);
    const legacyImage = asImageArray(req.validatedData.image);
    const images = await resolveFinalImagesArray({
      mode: 'create',
      existingDbImages: [],
      existingImagesFromUI: mergeUniqueImages(bodyImages, legacyImage),
      deletedImages: asImageArray(req.validatedData.deletedImages),
      uploadedImages,
    });

    if (images.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one property image is required',
      });
    }

    const property = new Property({
      ...req.validatedData,
      images,
      image: null,
    });
    // Legacy single-image field is intentionally nulled after array migration.
    console.log('[DB] Saving property create with images:', images.length);
    await property.save();

    res.status(201).json({ 
      success: true, 
      message: 'Property created successfully',
      property: normalizePropertyImages(property)
    });
  } catch (error) {
    console.error('createProperty error:', error);
    next(error);
  }
};

const updateProperty = async (req, res, next) => {
  try {
    console.log('[Controller] updateProperty started');
    const validatedData = req.validatedData || {};
    const existingProperty = await Property.findById(req.params.id);

    if (!existingProperty) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    const uploadedImages = asImageArray((req.files || []).map((file) => file.path || file.secure_url || file.url));
    // Frontend controls which existing images should survive after edit.
    const existingImagesFromBody = mergeUniqueImages(
      parseJsonImageArray(req.body?.existingImages),
      asImageArray(validatedData.existingImages)
    );
    const deletedImages = mergeUniqueImages(
      parseJsonImageArray(req.body?.deletedImages),
      asImageArray(validatedData.deletedImages || validatedData.removedImages)
    );
    const deletedSet = new Set(deletedImages);
    const retainedImages = existingImagesFromBody.filter((url) => !deletedSet.has(url));
    // Final list = kept old URLs + newly uploaded files.
    const finalImagesArray = mergeUniqueImages(retainedImages, uploadedImages);

    console.log('FRONTEND SENT THESE IMAGES:', req.body.existingImages);
    console.log('FRONTEND SENT DELETED IMAGES:', req.body.deletedImages);
    console.log('SAVING TO DB:', finalImagesArray);

    if (finalImagesArray.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one property image is required',
      });
    }

    const updateData = {
      ...validatedData,
      image: null,
    };
    delete updateData.images;
    delete updateData.deletedImages;
    delete updateData.removedImages;
    delete updateData.existingImages;

    console.log('[DB] Updating property with strict images overwrite');
    // Force overwrite prevents deleted images from sneaking back in.
    const property = await Property.findByIdAndUpdate(req.params.id, {
      $set: {
        ...updateData,
        images: finalImagesArray,
        image: null,
      },
    }, {
      new: true,
      runValidators: true,
    });

    const previousDbImages = asImageArray(existingProperty.images);
    const finalImageSet = new Set(finalImagesArray);
    // Anything removed from DB should also be cleaned from Cloudinary.
    const removedImages = previousDbImages.filter((url) => !finalImageSet.has(url));

    if (removedImages.length > 0) {
      await Promise.allSettled(
        removedImages
          .map(extractCloudinaryPublicId)
          .filter(Boolean)
          .map((publicId) => cloudinary.uploader.destroy(publicId, { invalidate: true, resource_type: 'image' }))
      );
    }

    res.json({
      success: true, 
      message: 'Property updated successfully',
      property: normalizePropertyImages(property)
    });
  } catch (error) {
    console.error('updateProperty error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({
        success: false,
        message: 'Property not found',
      });
    }
    next(error);
  }
};

const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findByIdAndDelete(req.params.id);

    if (!property) {
      return res.status(404).json({ 
        success: false,
        message: 'Property not found' 
      });
    }

    res.json({ 
      success: true, 
      message: 'Property deleted successfully' 
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({
        success: false,
        message: 'Property not found',
      });
    }
    next(error);
  }
};

module.exports = {
  getAllProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
};
