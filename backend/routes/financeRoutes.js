
const express = require("express");
const router = express.Router();

const {
  settleRefundInstallment,
  getFinancialReport,
  getAuditTrail
} = require("../controllers/financeController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.post("/refunds/settle", protect, authorize("Admin"), settleRefundInstallment);
router.get("/reports/financial", protect, authorize("Admin"), getFinancialReport);
router.get("/audit", protect, authorize("Admin"), getAuditTrail);

module.exports = router;
