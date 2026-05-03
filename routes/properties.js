const express = require('express');
const router = express.Router();
const {
  getAllProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
} = require('../controllers/propertyController');
const validateProperty = require('../validators/propertyValidator');
const { authenticate, checkReadOnly } = require('../middleware/auth');
const upload = require('../middleware/propertyUpload');
const logMulterStart = (req, res, next) => {
  // Handy breadcrumb when debugging multipart requests.
  console.log(`[Multer] Starting ${req.method} ${req.originalUrl}`);
  next();
};

router.get('/', getAllProperties);
router.get('/:id', getPropertyById);
router.post('/', authenticate, checkReadOnly, logMulterStart, upload.array('images', 20), validateProperty, createProperty);
router.put('/:id', authenticate, checkReadOnly, logMulterStart, upload.array('images', 20), validateProperty, updateProperty);
router.delete('/:id', authenticate, checkReadOnly, deleteProperty);

module.exports = router;
