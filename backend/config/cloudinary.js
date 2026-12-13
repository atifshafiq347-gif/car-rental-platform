import { v2 as cloudinary } from "cloudinary";

let configured = false;

export const getCloudinary = () => {
  if (!configured) {
    const {
      CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET,
    } = process.env;

    if (
      !CLOUDINARY_CLOUD_NAME ||
      !CLOUDINARY_API_KEY ||
      !CLOUDINARY_API_SECRET ||
      CLOUDINARY_CLOUD_NAME.includes("your_") ||
      CLOUDINARY_API_KEY.includes("your_") ||
      CLOUDINARY_API_SECRET.includes("your_")
    ) {
      throw new Error(
        "Missing Cloudinary configuration. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env."
      );
    }

    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }

  return cloudinary;
};

export default cloudinary;
