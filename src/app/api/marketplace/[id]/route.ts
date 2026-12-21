import { NextResponse } from "next/server";
import type {
  MarketplaceCategory,
  MarketplaceCondition,
  MarketplaceModerationStatus
} from "@/lib/marketplace";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CONDITIONS,
  MARKETPLACE_MAX_LENGTHS
} from "@/lib/marketplace";
import { validateOrigin } from "@/lib/marketplace-auth";
import {
  canModifyListing,
  getMarketplaceSessionUser,
  isMarketplaceAdmin
} from "@/lib/marketplace-authz";
import { isAllowedMarketplaceImageUrl, isValidHttpUrl } from "@/lib/marketplace-images";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  MarketplaceConflictError,
  deleteMarketplaceListing,
  getMarketplaceListingById,
  updateMarketplaceListing
} from "@/lib/marketplace-store";

const CONFLICT_RESPONSE = {
  error: "This listing changed since you loaded it. Reload and try again."
};

type RouteContext = {
  params: Promise<{ id: string }>;
};

function parseRevision(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const sessionUser = await getMarketplaceSessionUser(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const originCheck = validateOrigin(request);
  if (!originCheck.valid) {
    return NextResponse.json(
      { error: "Invalid origin", origin: originCheck.origin },
      { status: 403 }
    );
  }

  const rateLimit = await checkSharedRateLimit(
    `marketplace:patch:${getClientIp(request)}`,
    {
      limit: Number.parseInt(process.env.MARKETPLACE_WRITE_RATE_LIMIT_MAX || "10", 10),
      windowMs: Number.parseInt(process.env.MARKETPLACE_WRITE_RATE_LIMIT_WINDOW_MS || "60000", 10)
    }
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded",
        retryAfterSeconds: rateLimit.retryAfterSeconds
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds)
        }
      }
    );
  }

  const payload = await request.json().catch(() => null);

  const patch: {
    title?: string;
    tag?: string;
    category?: MarketplaceCategory;
    condition?: MarketplaceCondition;
    city?: string;
    shipping?: boolean;
    priceUsd?: number;
    description?: string;
    imageUrl?: string;
    status?: MarketplaceModerationStatus;
  } = {};

  const errors: string[] = [];

  if (payload?.title !== undefined) {
    if (typeof payload.title !== "string" || payload.title.trim().length < 4) {
      errors.push("title must be at least 4 characters");
    } else {
      patch.title = payload.title.trim();
    }
  }

  if (payload?.tag !== undefined) {
    if (typeof payload.tag !== "string" || payload.tag.trim().length < 3) {
      errors.push("tag must be at least 3 characters");
    } else {
      patch.tag = payload.tag.trim();
    }
  }

  if (payload?.category !== undefined) {
    if (!isCategory(payload.category)) {
      errors.push("invalid category");
    } else {
      patch.category = payload.category;
    }
  }

  if (payload?.condition !== undefined) {
    if (!isCondition(payload.condition)) {
      errors.push("invalid condition");
    } else {
      patch.condition = payload.condition;
    }
  }

  if (payload?.city !== undefined) {
    if (typeof payload.city !== "string" || payload.city.trim().length === 0) {
      errors.push("city is required");
    } else {
      patch.city = payload.city.trim();
    }
  }

  if (payload?.shipping !== undefined) {
    patch.shipping = Boolean(payload.shipping);
  }

  if (payload?.priceUsd !== undefined) {
    const parsed =
      typeof payload.priceUsd === "number"
        ? payload.priceUsd
        : Number.parseFloat(String(payload.priceUsd));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      errors.push("priceUsd must be a positive number");
    } else {
      patch.priceUsd = parsed;
    }
  }

  if (payload?.description !== undefined) {
    if (typeof payload.description !== "string" || payload.description.trim().length > 320) {
      errors.push("description must be 320 characters or fewer");
    } else {
      patch.description = payload.description.trim();
    }
  }

  if (payload?.imageUrl !== undefined) {
    if (typeof payload.imageUrl !== "string") {
      errors.push("imageUrl must be a valid http/https URL");
    } else if (payload.imageUrl.trim() !== "" && !isValidHttpUrl(payload.imageUrl)) {
      errors.push("imageUrl must be a valid http/https URL");
    } else if (payload.imageUrl.trim() !== "" && !isAllowedMarketplaceImageUrl(payload.imageUrl.trim())) {
      errors.push("imageUrl must be from an allowed domain");
    } else {
      patch.imageUrl = payload.imageUrl.trim();
    }
  }

  // The revision the caller's view was based on. Required on every edit so
  // a stale form never overwrites newer changes, and an admin never approves
  // content they did not review.
  const baseRevision = parseRevision(payload?.revision);
  if (baseRevision === null) {
    errors.push("revision is required and must be a positive integer");
  }

  if (payload?.status !== undefined) {
    if (!isModerationStatus(payload.status)) {
      errors.push("status must be approved, pending, or hidden");
    } else {
      patch.status = payload.status;
    }
  }

  for (const field of ["title", "tag", "city"] as const) {
    const max = MARKETPLACE_MAX_LENGTHS[field];
    if ((patch[field]?.length ?? 0) > max) errors.push(`${field} is too long (max ${max})`);
  }

  if (Object.keys(patch).length === 0) {
    errors.push("no valid fields to update");
  }

  if (errors.length > 0) {
    return NextResponse.json({ error: "Invalid payload", errors }, { status: 400 });
  }

  const existing = await getMarketplaceListingById(id);
  if (!existing) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  const isAdmin = isMarketplaceAdmin(sessionUser.id);
  const currentRevision = existing.revision ?? 1;

  if (baseRevision !== currentRevision) {
    return NextResponse.json(CONFLICT_RESPONSE, { status: 409 });
  }

  // Only treat this as a moderation action when status is actually
  // CHANGING - the seller edit form always echoes the current status back
  // in its PATCH body, so gating on mere presence would lock owners out of
  // editing their own price/condition/etc.
  if (patch.status !== undefined && patch.status !== existing.status && !isAdmin) {
    return NextResponse.json(
      { error: "Only an admin can change moderation status" },
      { status: 403 }
    );
  }

  if (!canModifyListing(existing, sessionUser.id, isAdmin)) {
    return NextResponse.json(
      { error: "You do not have permission to edit this listing" },
      { status: 403 }
    );
  }

  // Reviewed content changed by a non-admin goes back to review.
  const contentChanged = (
    ["title", "tag", "category", "city", "description", "imageUrl"] as const
  ).some((field) => patch[field] !== undefined && patch[field] !== (existing[field] ?? ""));
  if (!isAdmin && existing.status === "approved" && contentChanged) {
    patch.status = "pending";
  }

  // Written only if the row is still the one the checks above ran against.
  let updated;
  try {
    updated = await updateMarketplaceListing(id, patch, currentRevision);
  } catch (error) {
    if (error instanceof MarketplaceConflictError) {
      return NextResponse.json(CONFLICT_RESPONSE, { status: 409 });
    }
    throw error;
  }
  if (!updated) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  return NextResponse.json({
    listing: updated,
    message: "Listing updated"
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const sessionUser = await getMarketplaceSessionUser(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const originCheck = validateOrigin(request);
  if (!originCheck.valid) {
    return NextResponse.json(
      { error: "Invalid origin", origin: originCheck.origin },
      { status: 403 }
    );
  }

  const rateLimit = await checkSharedRateLimit(
    `marketplace:delete:${getClientIp(request)}`,
    {
      limit: Number.parseInt(process.env.MARKETPLACE_WRITE_RATE_LIMIT_MAX || "10", 10),
      windowMs: Number.parseInt(process.env.MARKETPLACE_WRITE_RATE_LIMIT_WINDOW_MS || "60000", 10)
    }
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded",
        retryAfterSeconds: rateLimit.retryAfterSeconds
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds)
        }
      }
    );
  }

  // The revision the caller saw, so a delete never removes a newer version.
  const baseRevision = parseRevision(
    Number(new URL(request.url).searchParams.get("revision") ?? Number.NaN)
  );
  if (baseRevision === null) {
    return NextResponse.json(
      { error: "Invalid payload", errors: ["revision is required and must be a positive integer"] },
      { status: 400 }
    );
  }

  const existing = await getMarketplaceListingById(id);
  if (!existing) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  const isAdmin = isMarketplaceAdmin(sessionUser.id);
  if (!canModifyListing(existing, sessionUser.id, isAdmin)) {
    return NextResponse.json(
      { error: "You do not have permission to delete this listing" },
      { status: 403 }
    );
  }

  if (baseRevision !== (existing.revision ?? 1)) {
    return NextResponse.json(CONFLICT_RESPONSE, { status: 409 });
  }

  try {
    await deleteMarketplaceListing(id, baseRevision);
  } catch (error) {
    if (error instanceof MarketplaceConflictError) {
      return NextResponse.json(CONFLICT_RESPONSE, { status: 409 });
    }
    throw error;
  }
  return NextResponse.json({ message: "Listing deleted" });
}

function isCategory(value: unknown): value is MarketplaceCategory {
  return MARKETPLACE_CATEGORIES.some((item) => item.value === value);
}

function isCondition(value: unknown): value is MarketplaceCondition {
  return MARKETPLACE_CONDITIONS.some((item) => item.value === value);
}

function isModerationStatus(value: unknown): value is MarketplaceModerationStatus {
  return value === "approved" || value === "pending" || value === "hidden";
}
