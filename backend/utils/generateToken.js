import jwt from "jsonwebtoken";

/**
 * JWT issuing and verification.
 *
 * Tokens are signed with HS256, a fixed issuer/audience and a token version
 * (`tv`) claim. Bumping User.tokenVersion (password change/reset) invalidates
 * every previously issued token for that account.
 */

const JWT_ALGORITHM = "HS256";

const issuer = () => process.env.JWT_ISSUER || "driveeasy-api";
const audience = () => process.env.JWT_AUDIENCE || "driveeasy-app";

function requireSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment variables");
  }
  return process.env.JWT_SECRET;
}

const generateToken = (user) => {
  const id = user && typeof user === "object" ? user._id || user.id : user;
  const tokenVersion = user && typeof user === "object" ? Number(user.tokenVersion || 0) : 0;

  return jwt.sign({ id, tv: tokenVersion }, requireSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    algorithm: JWT_ALGORITHM,
    issuer: issuer(),
    audience: audience(),
  });
};

export function verifyToken(token) {
  return jwt.verify(token, requireSecret(), {
    algorithms: [JWT_ALGORITHM],
    issuer: issuer(),
    audience: audience(),
  });
}

export default generateToken;
