
const express = require("express");
const router = express.Router();

const {
  generateInvoice,
  getInvoiceByEntry,
  getInvoiceById,
  listInvoices
} = require("../controllers/invoiceController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/entry/:entryId", protect, authorize("Participant", "Organizer", "Admin"), getInvoiceByEntry);
router.get("/:id", protect, authorize("Admin"), getInvoiceById);
router.get("/", protect, authorize("Admin"), listInvoices);

module.exports = router;
