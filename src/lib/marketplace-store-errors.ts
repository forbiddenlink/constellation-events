/** The listing changed since the caller read it (optimistic-concurrency miss). */
export class MarketplaceConflictError extends Error {
  constructor() {
    super("Listing changed since it was loaded");
    this.name = "MarketplaceConflictError";
  }
}
