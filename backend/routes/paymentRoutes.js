
const express = require("express");
const router = express.Router();

const {
  submitPayment,
  verifyPayment,
  rejectPayment,
  getPaymentByReference,
  getMyPayments
} = require("../controllers/paymentController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/submit", protect, authorize("Participant"), submitPayment);
router.get("/my", protect, authorize("Participant"), getMyPayments);
router.get("/reference/:reference", protect, authorize("Admin"), getPaymentByReference);
router.patch("/:paymentId/verify", protect, authorize("Admin"), verifyPayment);
router.patch("/:paymentId/reject", protect, authorize("Admin"), rejectPayment);

module.exports = router;
