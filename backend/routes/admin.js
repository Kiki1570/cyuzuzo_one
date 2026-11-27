const express = require("express");
const ComputerRecord = require("../models/ComputerRecord");
const { requireAdmin } = require("../middleware/requireAdmin");

const router = express.Router();
router.use(requireAdmin);
const statuses = ["not_deposited", "deposited", "withdrawn"];

router.get("/summary", async (_req, res, next) => {
  try { res.json(await ComputerRecord.summary()); }
  catch (error) { next(error); }
});

router.get("/records", async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim().slice(0, 100);
    const status = String(req.query.status || "all");
    if (status !== "all" && !statuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status filter" });
    }
    res.json(await ComputerRecord.list({ search, status }));
  } catch (error) { next(error); }
});

router.post("/records", async (req, res, next) => {
  try {
    const personName = String(req.body.personName || "").trim();
    const computerName = String(req.body.computerName || "").trim();
    if (!personName || personName.length > 120 || !computerName || computerName.length > 120) {
      return res.status(400).json({ message: "Person and computer names are required (maximum 120 characters each)" });
    }
    res.status(201).json(await ComputerRecord.create({ personName, computerName, admin: req.admin }));
  } catch (error) { next(error); }
});

router.patch("/records/:id/status", async (req, res, next) => {
  try {
    const id = String(req.params.id);
    if (!/^\d+$/.test(id)) return res.status(400).json({ message: "Invalid record ID" });
    const status = String(req.body.status || "");
    const note = String(req.body.note || "").trim();
    if (!["deposited", "withdrawn"].includes(status)) {
      return res.status(400).json({ message: "Choose deposited or withdrawn" });
    }
    if (note.length > 500) return res.status(400).json({ message: "Note must be 500 characters or fewer" });
    const result = await ComputerRecord.changeStatus({ id, status, note, admin: req.admin });
    if (result.notFound) return res.status(404).json({ message: "Record not found" });
    if (result.unchanged) return res.status(409).json({ message: "This computer already has that status" });
    res.json(result.record);
  } catch (error) { next(error); }
});

module.exports = router;
