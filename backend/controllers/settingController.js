import { getSiteSettings } from "../models/Setting.js";

export const getPublicSettings = async (req, res, next) => {
  try {
    const settings = await getSiteSettings();
    return res.json({
      status: "SUCCESS",
      settings: {
        siteName: settings.siteName,
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        supportAddress: settings.supportAddress,
        currency: settings.currency,
      },
    });
  } catch (error) {
    next(error);
  }
};
