import mongoose from "mongoose";
import SupportMessage from "../models/SupportMessage.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/support — contact/support form (also used by the live chat hand-off)
export const createSupportMessage = async (req, res, next) => {
  try {
    const { name, email, subject = "", message } = req.body || {};
    if (!String(name || "").trim()) return fail(res, 400, "Your name is required.");
    if (!EMAIL_PATTERN.test(String(email || "").trim())) return fail(res, 400, "Enter a valid email address.");
    if (String(message || "").trim().length < 10) return fail(res, 400, "Please describe your request in at least 10 characters.");

    const saved = await SupportMessage.create({
      name: String(name).trim().slice(0, 100),
      email: String(email).trim().toLowerCase().slice(0, 160),
      subject: String(subject).trim().slice(0, 160),
      message: String(message).trim().slice(0, 4000),
      user: req.user?._id,
    });

    return res.status(201).json({
      status: "SUCCESS",
      message: "Thanks — our support team will reply by email within one business day.",
      ticket: { id: saved._id, status: saved.status, createdAt: saved.createdAt },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/support — admin-only ticket list
export const getSupportMessages = async (req, res, next) => {
  try {
    const messages = await SupportMessage.find().sort({ createdAt: -1 }).limit(100);
    return res.json({ status: "SUCCESS", count: messages.length, messages });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/support/:id — admin ticket triage
export const updateSupportMessage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid ticket ID.");
    const status = req.body.status;
    if (!["open", "in_progress", "resolved"].includes(status)) {
      return fail(res, 400, "Status must be open, in_progress, or resolved.");
    }
    const ticket = await SupportMessage.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { returnDocument: "after" }
    );
    if (!ticket) return fail(res, 404, "Support ticket not found.");
    return res.json({ status: "SUCCESS", message: `Ticket marked ${status}.`, ticket });
  } catch (error) {
    next(error);
  }
};
