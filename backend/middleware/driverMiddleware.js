import DriverProfile from "../models/DriverProfile.js";

const fail = (res, code, message) => res.status(code).json({ status: "ERROR", message });

/**
 * Loads the driver profile for the signed-in user. Used by every driver
 * endpoint so approval/availability checks are never duplicated ad hoc.
 */
export const attachDriverProfile = async (req, res, next) => {
  try {
    const profile = await DriverProfile.findOne({ user: req.user._id });
    if (!profile) {
      return fail(res, 404, "No driver profile exists for this account. Apply as a driver first.");
    }
    req.driverProfile = profile;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireApprovedDriver = (req, res, next) => {
  const profile = req.driverProfile;
  if (!profile) return fail(res, 404, "Driver profile not found.");
  if (profile.approvalStatus === "suspended") {
    return fail(res, 403, "Your driver account is suspended. Contact support.");
  }
  if (profile.approvalStatus !== "approved") {
    return fail(res, 403, "Your driver account must be approved by an admin before you can accept rides.");
  }
  return next();
};

export { fail as driverFail };
