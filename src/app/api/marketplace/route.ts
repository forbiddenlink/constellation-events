import { NextResponse } from "next/server";
import type {
  MarketplaceCategory,
  MarketplaceCondition,
} from "@/lib/marketplace";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CONDITIONS,
  MARKETPLACE_MAX_LENGTHS,
  getMarketplaceListings,
  parseMarketplaceFilters,
} from "@/lib/marketplace";
import {
  getMarketplaceWriteAuth,
  getMarketplaceWriteTokenHeaderName,
  isMarketplaceWriteProtected,
  validateOrigin,
} from "@/lib/marketplace-auth";
import { getMarketplaceSessionUser, isMarketplaceAdmin } from "@/lib/marketplace-authz";
import {
  isAllowedMarketplaceImageUrl,
  isValidHttpUrl,
} from "@/lib/marketplace-images";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createMarketplaceListing,
  listMarketplaceListings,
} from "@/lib/marketplace-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsedFilters = parseMarketplaceFilters(searchParams);
  const writeAuth = getMarketplaceWriteAuth(request);
  // scope=all (moderation view) is also reachable by a signed-in admin
  // session, not only the legacy write token - the token stays as a
  // fallback for any existing caller that used it.
  // The write token is a server-held operator secret, so it counts as admin here.
  const sessionUser = await getMarketplaceSessionUser(request);
  const isSessionAdmin = sessionUser ? isMarketplaceAdmin(sessionUser.id) : false;
  // mine=1: the signed-in seller's own listings in every status (pending,
  // hidden), so they can see and edit what is waiting for review.
  const mine = searchParams.get("mine") === "1";
  if (mine && !sessionUser) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const filters = {
    ...parsedFilters,
    visibility:
      mine ||
      (parsedFilters.visibility === "all" &&
        ((writeAuth.allowed && writeAuth.writeProtected) || isSessionAdmin))
        ? "all"
        : "public",
  } as const;
  const allListings = await listMarketplaceListings();
  const source = mine
    ? allListings.filter((listing) => listing.sellerId === sessionUser?.id)
    : allListings;
  // sellerId is an internal auth user id, so only say whether it is the viewer.
  const listings = getMarketplaceListings(filters, source).map(
    ({ sellerId, ...listing }) => ({
      ...listing,
      isOwner: Boolean(sessionUser && sellerId === sessionUser.id),
    }),
  );

  return NextResponse.json({
    listings,
    count: listings.length,
    filters,
    viewer: { isAdmin: isSessionAdmin },
    auth: {
      writeProtected: isMarketplaceWriteProtected(),
      tokenHeader: getMarketplaceWriteTokenHeaderName(),
    },
    generatedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  const sessionUser = await getMarketplaceSessionUser(request);
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Sign in required to create a listing" },
      { status: 401 },
    );
  }

  const originCheck = validateOrigin(request);
  if (!originCheck.valid) {
    return NextResponse.json(
      { error: "Invalid origin", origin: originCheck.origin },
      { status: 403 },
    );
  }

  const rateLimit = await checkSharedRateLimit(`marketplace:post:${getClientIp(request)}`, {
    limit: Number.parseInt(
      process.env.MARKETPLACE_WRITE_RATE_LIMIT_MAX || "10",
      10,
    ),
    windowMs: Number.parseInt(
      process.env.MARKETPLACE_WRITE_RATE_LIMIT_WINDOW_MS || "60000",
      10,
    ),
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const payload = await request.json().catch(() => null);

  const title = typeof payload?.title === "string" ? payload.title.trim() : "";
  const tag = typeof payload?.tag === "string" ? payload.tag.trim() : "";
  const category = payload?.category as MarketplaceCategory | undefined;
  const condition = payload?.condition as MarketplaceCondition | undefined;
  const city = typeof payload?.city === "string" ? payload.city.trim() : "";
  const description =
    typeof payload?.description === "string"
      ? payload.description.trim()
      : undefined;
  const imageUrl =
    typeof payload?.imageUrl === "string" ? payload.imageUrl.trim() : undefined;
  const shipping = Boolean(payload?.shipping);
  const priceUsd =
    typeof payload?.priceUsd === "number"
      ? payload.priceUsd
      : Number.parseFloat(String(payload?.priceUsd ?? ""));

  const errors: string[] = [];
  if (title.length < 4) errors.push("title must be at least 4 characters");
  if (tag.length < 3) errors.push("tag must be at least 3 characters");
  if (!isCategory(category)) errors.push("invalid category");
  if (!isCondition(condition)) errors.push("invalid condition");
  if (!city) errors.push("city is required");
  for (const [field, value] of Object.entries({ title, tag, city })) {
    const max = MARKETPLACE_MAX_LENGTHS[field as keyof typeof MARKETPLACE_MAX_LENGTHS];
    if (value.length > max) errors.push(`${field} is too long (max ${max})`);
  }
  if (!Number.isFinite(priceUsd) || priceUsd <= 0)
    errors.push("priceUsd must be a positive number");
  if (description && description.length > 320)
    errors.push("description is too long (max 320)");
  if (imageUrl && !isValidHttpUrl(imageUrl))
    errors.push("imageUrl must be a valid http/https URL");
  if (
    imageUrl &&
    isValidHttpUrl(imageUrl) &&
    !isAllowedMarketplaceImageUrl(imageUrl)
  ) {
    errors.push("imageUrl must be from an allowed domain");
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { error: "Invalid payload", errors },
      { status: 400 },
    );
  }

  const validatedCategory = category as MarketplaceCategory;
  const validatedCondition = condition as MarketplaceCondition;
  const isAdmin = isMarketplaceAdmin(sessionUser.id);

  const listing = await createMarketplaceListing({
    title,
    tag,
    category: validatedCategory,
    condition: validatedCondition,
    city,
    shipping,
    priceUsd,
    status: isAdmin ? "approved" : "pending",
    description,
    imageUrl,
    sellerId: sessionUser.id,
  });

  // Trigger event ingestion background job
  const { ingestEventsForListing } = await import("@/trigger/ingest-events");
  ingestEventsForListing
    .trigger({ listingId: listing.id })
    .catch((err) => console.error("Trigger job error:", err));

  return NextResponse.json(
    {
      listing,
      message: "Listing created",
    },
    { status: 201 },
  );
}

function isCategory(value: unknown): value is MarketplaceCategory {
  return MARKETPLACE_CATEGORIES.some((item) => item.value === value);
}

function isCondition(value: unknown): value is MarketplaceCondition {
  return MARKETPLACE_CONDITIONS.some((item) => item.value === value);
}
