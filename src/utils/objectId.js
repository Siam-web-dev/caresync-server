import { ObjectId } from "mongodb";
import { ApiError } from "./ApiError.js";

export function isValidObjectId(id) {
  return typeof id === "string" && ObjectId.isValid(id) && new ObjectId(id).toString() === id;
}

export function toObjectId(id, label = "ID") {
  if (!isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${label} format.`);
  }
  return new ObjectId(id);
}
