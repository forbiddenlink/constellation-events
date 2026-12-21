import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type {
  MarketplaceCategory,
  MarketplaceCondition,
  MarketplaceModerationStatus,
  MarketplaceListing
} from "@/lib/marketplace";
import { DEFAULT_MARKETPLACE_LISTINGS } from "@/lib/marketplace";
import { MarketplaceConflictError } from "@/lib/marketplace-store-errors";

export { MarketplaceConflictError } from "@/lib/marketplace-store-errors";

export type CreateListingInput = {
  title: string;
  tag: string;
  category: MarketplaceCategory;
  condition: MarketplaceCondition;
  priceUsd: number;
  city: string;
  shipping: boolean;
  status?: MarketplaceModerationStatus;
  description?: string;
  imageUrl?: string;
  /** Set once at creation from the authenticated session; never patchable. */
  sellerId?: string | null;
};

export type UpdateListingInput = Partial<Omit<CreateListingInput, "sellerId">>;

let cachedListings: MarketplaceListing[] | null = null;

type PgStore = ReturnType<typeof import("@/lib/marketplace-store-pg").createPgMarketplaceStore>;

/**
 * With DATABASE_URL set, listings live in Postgres (shared by every server
 * instance). Without it (local dev, tests, a preview with no database) they
 * fall back to the JSON file below. Imported lazily so the file-only path
 * never loads pg.
 */
async function getPgStore(): Promise<PgStore | null> {
  if (!process.env.DATABASE_URL) return null;
  const [{ getDbPool }, { createPgMarketplaceStore }] = await Promise.all([
    import("@/lib/db"),
    import("@/lib/marketplace-store-pg")
  ]);
  return createPgMarketplaceStore(getDbPool());
}
let writeQueue = Promise.resolve();

/**
 * Resolve where listings are persisted. On Vercel the deployment (/var/task) is
 * read-only, so only the tmp dir is writable (per-instance and ephemeral).
 */
export function resolveMarketplaceDataDir(
  env: Record<string, string | undefined>,
  cwd: string,
  tmp: string
) {
  if (env.MARKETPLACE_DATA_DIR) return env.MARKETPLACE_DATA_DIR;
  if (env.VERCEL) return path.join(tmp, "marketplace");
  return path.join(cwd, "data", "marketplace");
}

function getDataDir() {
  return resolveMarketplaceDataDir(process.env, process.cwd(), tmpdir());
}

function getListingsFilePath() {
  return path.join(getDataDir(), "listings.json");
}

async function ensureLoaded() {
  if (cachedListings) return;

  const filePath = getListingsFilePath();
  try {
    const content = await readFile(filePath, "utf8");
    const parsed = JSON.parse(content) as MarketplaceListing[];
    cachedListings = Array.isArray(parsed)
      ? parsed
          .map((listing) => normalizeMarketplaceListing(listing))
          .filter((listing): listing is MarketplaceListing => Boolean(listing))
      : [];
  } catch {
    // Seed data is static and already in the bundle; no need to write it out.
    // The first real mutation flushes (and creates the directory) itself.
    cachedListings = [...DEFAULT_MARKETPLACE_LISTINGS];
  }
}

async function flush() {
  const snapshot = cachedListings ?? [];
  const filePath = getListingsFilePath();

  await mkdir(getDataDir(), { recursive: true });

  // Create the write operation
  const writeOp = writeQueue.then(async () => {
    await writeFile(filePath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  });

  // Update queue to continue after this operation (success or failure)
  // This ensures the queue chain is never broken by errors
  writeQueue = writeOp.catch((error) => {
    console.error("[marketplace-store] Write failed:", error);
    // Swallow error for queue continuity - caller will still see it
  });

  // Await the original operation so caller sees any errors
  await writeOp;
}

export async function listMarketplaceListings() {
  // A database failure must surface as an error, not as the sample listings.
  const pg = await getPgStore();
  if (pg) return pg.list();
  try {
    await ensureLoaded();
    return [...(cachedListings ?? [])];
  } catch (error) {
    console.error("[marketplace] Failed to list listings:", error);
    return [...DEFAULT_MARKETPLACE_LISTINGS];
  }
}

export async function getMarketplaceListingById(id: string): Promise<MarketplaceListing | null> {
  const pg = await getPgStore();
  if (pg) return pg.getById(id);
  await ensureLoaded();
  return (cachedListings ?? []).find((listing) => listing.id === id) ?? null;
}

export async function createMarketplaceListing(
  input: CreateListingInput
): Promise<MarketplaceListing> {
  const listing: MarketplaceListing = {
    id: buildListingId(),
    title: input.title.trim(),
    tag: input.tag.trim(),
    category: input.category,
    condition: input.condition,
    priceUsd: Math.round(input.priceUsd),
    city: input.city.trim(),
    shipping: Boolean(input.shipping),
    sellerRating: 4.7,
    status: input.status ?? "approved",
    postedAt: new Date().toISOString(),
    description: input.description?.trim() || undefined,
    imageUrl: input.imageUrl?.trim() || undefined,
    sellerId: input.sellerId ?? null,
    revision: 1
  };

  const pg = await getPgStore();
  if (pg) return pg.create(listing);

  await ensureLoaded();
  cachedListings = [listing, ...(cachedListings ?? [])];
  await flush();
  return listing;
}

/**
 * Applies the keys present in `patch`. With `expectedRevision`, throws
 * MarketplaceConflictError when the listing changed since it was read.
 */
export async function updateMarketplaceListing(
  id: string,
  patch: UpdateListingInput,
  expectedRevision?: number
): Promise<MarketplaceListing | null> {
  const pg = await getPgStore();
  if (pg) return pg.update(id, patch, expectedRevision);

  await ensureLoaded();
  const listings = cachedListings ?? [];
  const index = listings.findIndex((listing) => listing.id === id);
  if (index === -1) return null;

  const current = listings[index];
  if (expectedRevision !== undefined && (current.revision ?? 1) !== expectedRevision) {
    throw new MarketplaceConflictError();
  }
  const updated: MarketplaceListing = {
    ...current,
    ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
    ...(patch.tag !== undefined ? { tag: patch.tag.trim() } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    ...(patch.condition !== undefined ? { condition: patch.condition } : {}),
    ...(patch.priceUsd !== undefined ? { priceUsd: Math.round(patch.priceUsd) } : {}),
    ...(patch.city !== undefined ? { city: patch.city.trim() } : {}),
    ...(patch.shipping !== undefined ? { shipping: Boolean(patch.shipping) } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.description !== undefined ? { description: patch.description.trim() || undefined } : {}),
    ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl.trim() || undefined } : {}),
    updatedAt: new Date().toISOString(),
    revision: (current.revision ?? 1) + 1
  };

  listings[index] = updated;
  cachedListings = listings;
  await flush();
  return updated;
}

export async function deleteMarketplaceListing(
  id: string,
  expectedRevision?: number
): Promise<boolean> {
  const pg = await getPgStore();
  if (pg) return pg.remove(id, expectedRevision);

  await ensureLoaded();
  const listings = cachedListings ?? [];
  const index = listings.findIndex((listing) => listing.id === id);
  if (index === -1) return false;
  if (expectedRevision !== undefined && (listings[index].revision ?? 1) !== expectedRevision) {
    throw new MarketplaceConflictError();
  }

  listings.splice(index, 1);
  cachedListings = listings;
  await flush();
  return true;
}

function buildListingId() {
  const base = Math.random().toString(36).slice(2, 8);
  return `mkp-${Date.now().toString(36)}-${base}`;
}

function normalizeMarketplaceListing(
  listing: Partial<MarketplaceListing>
): MarketplaceListing | null {
  if (
    !listing.id ||
    !listing.title ||
    !listing.tag ||
    !listing.category ||
    !listing.condition ||
    !listing.city ||
    !listing.postedAt
  ) {
    return null;
  }

  return {
    id: listing.id,
    title: String(listing.title),
    tag: String(listing.tag),
    category: listing.category,
    condition: listing.condition,
    priceUsd: Math.round(Number(listing.priceUsd ?? 0)),
    city: String(listing.city),
    shipping: Boolean(listing.shipping),
    sellerRating: Number(listing.sellerRating ?? 4.7),
    status:
      listing.status === "approved" ||
      listing.status === "pending" ||
      listing.status === "hidden"
        ? listing.status
        : "approved",
    postedAt: String(listing.postedAt),
    updatedAt: listing.updatedAt ? String(listing.updatedAt) : undefined,
    description: listing.description ? String(listing.description) : undefined,
    imageUrl: listing.imageUrl ? String(listing.imageUrl) : undefined,
    sellerId: listing.sellerId ? String(listing.sellerId) : null,
    revision: Number.isInteger(listing.revision) ? listing.revision : 1
  };
}

export function __resetMarketplaceStoreForTests() {
  cachedListings = null;
  writeQueue = Promise.resolve();
}
