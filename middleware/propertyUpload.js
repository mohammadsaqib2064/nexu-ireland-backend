const multer = require('multer');
const { storage } = require('../config/cloudinary');

const MAX_PROPERTY_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB (Cloudinary plan limit)

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_PROPERTY_IMAGE_SIZE,
    files: 20,
  },
});

module.exports = upload;
