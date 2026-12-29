import { jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { authConfig, getAuthJwks } from "../config/auth.js";
import { getDb, COLLECTIONS } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";

function extractBearerToken(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header || typeof header !== "string") return null;
  const parts = header.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") return null;
  return parts[1];
}

async function lookupDbUser(userId, email) {
  const db = getDb();
  const users = db.collection(COLLECTIONS.USERS);
  const projection = {
    name: 1,
    email: 1,
    role: 1,
    status: 1,
    image: 1,
    phone: 1,
    bio: 1,
    address: 1,
  };

  let user = null;
  if (userId && ObjectId.isValid(userId)) {
    user = await users.findOne({ _id: new ObjectId(userId) }, { projection });
  }
  if (!user && userId) {
    user = await users.findOne({ id: userId }, { projection });
  }
  if (!user && email) {
    user = await users.findOne({ email: String(email).toLowerCase() }, { projection });
  }
  return user;
}

async function resolveFromCookie(req) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  try {
    const res = await fetch(authConfig.sessionEndpoint, {
      method: "GET",
      headers: { cookie: cookieHeader },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.user?.id && !data?.user?.email) return null;
    return {
      id: String(data.user.id || ""),
      email: String(data.user.email || ""),
      name: data.user.name || "CareSync User",
      role: String(data.user.role || "user").toLowerCase(),
      status: String(data.user.status || "active").toLowerCase(),
      image: data.user.image || "",
    };
  } catch {
    return null;
  }
}

async function attachVerifiedUser(req, identity) {
  const dbUser = await lookupDbUser(identity.id, identity.email);
  const status = String(dbUser?.status || identity.status || "active").toLowerCase();

  if (status === "suspended") {
    throw new ApiError(403, "Your account has been suspended. Please contact support.");
  }

  req.user = {
    id: dbUser?._id ? dbUser._id.toString() : identity.id,
    email: dbUser?.email || identity.email,
    name: dbUser?.name || identity.name || "CareSync User",
    role: String(dbUser?.role || identity.role || "user").toLowerCase(),
    status,
    image: dbUser?.image || identity.image || "",
  };
}

/**
 * Verifies Better Auth JWT (signature, issuer, audience, expiry) via JWKS.
 * Falls back to secure HTTP-only Better Auth session cookie verification
 * when no Authorization bearer header is present.
 */
export async function verifyAuth(req, _res, next) {
  const token = extractBearerToken(req);

  try {
    if (token) {
      const { payload } = await jwtVerify(token, getAuthJwks(), {
        issuer: authConfig.issuer,
        audience: authConfig.audience,
      });

      const userId = String(payload.id || payload.sub || "");
      const email = payload.email ? String(payload.email) : "";
      if (!userId) {
        return next(new ApiError(401, "Invalid authentication token identity."));
      }

      await attachVerifiedUser(req, {
        id: userId,
        email,
        name: payload.name,
        role: payload.role,
        status: payload.status,
        image: payload.image,
      });
      return next();
    }

    const cookieUser = await resolveFromCookie(req);
    if (cookieUser) {
      await attachVerifiedUser(req, cookieUser);
      return next();
    }

    return next(new ApiError(401, "Authentication required. Missing or invalid credentials."));
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, "Invalid or expired authentication token."));
  }
}

export async function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  try {
    if (token) {
      const { payload } = await jwtVerify(token, getAuthJwks(), {
        issuer: authConfig.issuer,
        audience: authConfig.audience,
      });
      const userId = String(payload.id || payload.sub || "");
      if (userId) {
        await attachVerifiedUser(req, {
          id: userId,
          email: payload.email ? String(payload.email) : "",
          name: payload.name,
          role: payload.role,
          status: payload.status,
          image: payload.image,
        });
      }
    }
  } catch {
    // Ignore invalid optional tokens
  }
  return next();
}
