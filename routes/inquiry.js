const express = require('express');
const router = express.Router();
const { createInquiry, getAllInquiries, deleteInquiry } = require('../controllers/inquiryController');
const validateInquiry = require('../validators/inquiryValidator');
const { authenticate, checkReadOnly } = require('../middleware/auth');

router.post('/', validateInquiry, createInquiry);
// Admin panel list - protected so random users can't read lead data.
router.get('/', authenticate, getAllInquiries);
// Same write rule as properties: demo stays read-only.
router.delete('/:id', authenticate, checkReadOnly, deleteInquiry);

module.exports = router;
