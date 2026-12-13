import multer from "multer";
import { Readable } from "node:stream";
import { getCloudinary } from "../config/cloudinary.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 5;

// SVG is deliberately excluded: it is an XML document that can carry scripts.
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
    fields: 30,
  },
  fileFilter: (req, file, callback) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return callback(new Error("Only JPEG, PNG, WebP or GIF images are allowed."));
    }
    callback(null, true);
  },
});

export const uploadCarImages = upload.array("images", MAX_FILES);
export const uploadAvatarImage = upload.single("avatar");
export const uploadDriverDocument = upload.single("document");

/**
 * The declared Content-Type can lie, so the actual file signature is checked
 * before anything is sent to Cloudinary or stored in MongoDB.
 */
export function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";

  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }

  const header = buffer.subarray(0, 6).toString("ascii");
  if (header === "GIF87a" || header === "GIF89a") return "image/gif";

  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export const validateImageContents = (req, res, next) => {
  const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
  for (const file of files) {
    if (!sniffImageType(file.buffer)) {
      return res.status(400).json({
        status: "ERROR",
        message: "The uploaded file is not a valid JPEG, PNG, WebP or GIF image.",
      });
    }
  }
  next();
};

export const uploadBufferToCloudinary = (buffer, folder = "car-rental/cars", mimetype = "image/jpeg", options = {}) =>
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
      { folder, resource_type: "image", ...options },
      (error, result) => {
        if (error) return reject(error);
        if (!result) return reject(new Error("Cloudinary upload returned no result."));
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });

/**
 * Short-lived signed URL for a private/authenticated Cloudinary asset.
 * Returns "" when Cloudinary is not configured or signing fails.
 */
export function signedCloudinaryUrl(publicId, { expiresInSeconds = 300 } = {}) {
  if (!publicId) return "";
  try {
    const cloudinary = getCloudinary();
    return cloudinary.url(publicId, {
      type: "authenticated",
      resource_type: "image",
      secure: true,
      sign_url: true,
      expires_at: Math.floor(Date.now() / 1000) + Math.max(30, expiresInSeconds),
    });
  } catch {
    return "";
  }
}

/**
 * Driver documents are personal identity data. New uploads are stored as
 * authenticated Cloudinary assets and only exposed through short-lived signed
 * URLs; legacy public uploads keep their stored URL.
 */
export const serializeDriverDocuments = (documents = []) =>
  documents.map((document) => {
    const item = document?.toObject ? document.toObject() : { ...document };
    if (item.deliveryType === "authenticated" && item.publicId) {
      const signed = signedCloudinaryUrl(item.publicId);
      if (signed) item.url = signed;
    }
    return item;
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
