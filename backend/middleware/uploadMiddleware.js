import multer from "multer";
import { Readable } from "node:stream";
import { getCloudinary } from "../config/cloudinary.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
  },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype?.startsWith("image/")) {
      return callback(new Error("Only image files are allowed."));
    }
    callback(null, true);
  },
});

export const uploadCarImages = upload.array("images", MAX_FILES);
export const uploadAvatarImage = upload.single("avatar");
export const uploadDriverDocument = upload.single("document");

export const uploadBufferToCloudinary = (buffer, folder = "car-rental/cars", mimetype = "image/jpeg") =>
  new Promise((resolve, reject) => {
    let cloudinary;
    try {
      cloudinary = getCloudinary();
    } catch (error) {
      // Development fallback when Cloudinary is not configured: keep the uploaded
      // image as a data URL so car submission still works without external storage.
      resolve({ url: `data:${mimetype};base64,${buffer.toString("base64")}`, publicId: "" });
      return;
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        if (!result) return reject(new Error("Cloudinary upload returned no result."));
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });

export const deleteCloudinaryImages = async (images = []) => {
  const cloudinary = getCloudinary();
  const publicIds = images.map((image) => image?.publicId).filter(Boolean);

  await Promise.allSettled(
    publicIds.map((publicId) =>
      cloudinary.uploader.destroy(publicId, { resource_type: "image" })
    )
  );
};
