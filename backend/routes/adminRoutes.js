import express from "express";
import {
  getDashboardStats, getAllUsers, blockUser, unblockUser, bulkBlockUsers,
  getAllOwners, approveOwner, rejectOwner, getRevenueChart, getAllCarsAdmin,
  getAllBookingsAdmin, updateBookingStatusAdmin,
  getAdminReviews, approveReview, deleteReviewAdmin,
  createCarAdmin, updateCarAdmin,
  getAdminSettings, updateAdminSettings,
  getAdminReport, getServerStatus,
} from "../controllers/adminController.js";
import {
  listDrivers, getDriverDetails, approveDriver, rejectDriver,
  suspendDriver, reactivateDriver, getDriverAnalytics,
  getLiveTrips, getDriverPerformance, getDriverBookings,
} from "../controllers/adminDriverController.js";
import { refundBookingPayment } from "../controllers/paymentController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/dashboard", getDashboardStats);
router.get("/users", getAllUsers);
router.patch("/users/block", bulkBlockUsers);
router.patch("/users/:userId/block", blockUser);
router.patch("/users/:userId/unblock", unblockUser);
router.get("/owners", getAllOwners);
router.get("/cars", getAllCarsAdmin);
router.post("/cars", createCarAdmin);
router.put("/cars/:id", updateCarAdmin);
router.patch("/owners/:ownerId/approve", approveOwner);
router.patch("/owners/:ownerId/reject", rejectOwner);
router.get("/revenue-chart", getRevenueChart);
router.get("/reports", getAdminReport);
router.get("/bookings", getAllBookingsAdmin);
router.patch("/bookings/:id/status", updateBookingStatusAdmin);
router.post("/bookings/:id/refund", refundBookingPayment);
router.get("/reviews", getAdminReviews);
router.patch("/reviews/:id/approve", approveReview);
router.delete("/reviews/:id", deleteReviewAdmin);
router.get("/settings", getAdminSettings);
router.put("/settings", updateAdminSettings);
router.get("/server-status", getServerStatus);

// Driver management - static paths must precede /drivers/:driverId.
router.get("/drivers", listDrivers);
router.get("/drivers/analytics", getDriverAnalytics);
router.get("/drivers/performance", getDriverPerformance);
router.get("/drivers/:driverId", getDriverDetails);
router.patch("/drivers/:driverId/approve", approveDriver);
router.patch("/drivers/:driverId/reject", rejectDriver);
router.patch("/drivers/:driverId/suspend", suspendDriver);
router.patch("/drivers/:driverId/reactivate", reactivateDriver);
router.get("/driver-bookings", getDriverBookings);
router.get("/live-trips", getLiveTrips);

export default router;

