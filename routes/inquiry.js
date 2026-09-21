const express = require('express');
const router = express.Router();
const { createInquiry, getAllInquiries, deleteInquiry } = require('../controllers/inquiryController');
const validateInquiry = require('../validators/inquiryValidator');
const { authenticate, checkReadOnly } = require('../middleware/auth');

router.post('/', validateInquiry, createInquiry);
router.get('/', authenticate, getAllInquiries);
router.delete('/:id', authenticate, checkReadOnly, deleteInquiry);

module.exports = router;
