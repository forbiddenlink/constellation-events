import { isSeedListing, type MarketplaceListing } from "@/lib/marketplace";
import type { ListingItem } from "@/lib/mock";

type ListingModel = MarketplaceListing | ListingItem;

function isMarketplaceListing(listing: ListingModel): listing is MarketplaceListing {
  return "priceUsd" in listing;
}

function formatCondition(value: MarketplaceListing["condition"] | string) {
  if (value === "like-new" || value === "Like new") return "Like new";
  if (value === "excellent" || value === "Excellent") return "Excellent";
  if (value === "good" || value === "Good") return "Good";
  if (value === "fair" || value === "Fair") return "Fair";
  return "Fair";
}

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

export default function ListingCard({ listing }: { readonly listing: ListingModel }) {
  const price = isMarketplaceListing(listing) ? formatPrice(listing.priceUsd) : listing.price;
  const imageUrl = isMarketplaceListing(listing) ? listing.imageUrl : null;
  // Buyers (isOwner false) only see a status when the listing is not approved.
  const moderationStatus =
    isMarketplaceListing(listing) && (listing.isOwner !== false || listing.status !== "approved")
      ? listing.status
      : null;
  const isSample = isMarketplaceListing(listing) && isSeedListing(listing);

  let statusTone = "text-success border-success/40";
  if (moderationStatus === "hidden") statusTone = "text-ember border-ember/40";
  else if (moderationStatus === "pending") statusTone = "text-caution border-caution/40";

  return (
    <div className="group relative flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 py-4 px-4 transition-colors hover:bg-white/5">
        {/* Leading Data Block — photo-forward */}
        <div className="flex min-w-0 items-center gap-4">
            <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10 group-hover:ring-aurora/40">
                {imageUrl ? (
                    <div
                        className="h-full w-full bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                        style={{ backgroundImage: `url(${imageUrl})` }}
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_25%,rgba(56,189,248,0.28),transparent_60%),radial-gradient(circle_at_75%_80%,rgba(129,140,248,0.24),transparent_55%)]">
                        <svg className="h-6 w-6 text-starlight/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 3l2.09 6.26L20.5 9.5l-5 3.64L17.5 20 12 16.27 6.5 20l1.99-6.86-5-3.64 6.41-.24L12 3z" />
                        </svg>
                    </div>
                )}
            </div>

            <div className="min-w-0">
                <h3 className="text-sm font-semibold text-starlight group-hover:text-aurora transition-colors sm:truncate sm:max-w-[300px]">
                    {listing.title}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-starlight/50">
                    <span>{listing.tag}</span>
                    <span className="h-3 w-px bg-white/10" />
                    <span>{formatCondition(listing.condition)}</span>
                    {isSample && (
                        <>
                            <span className="h-3 w-px bg-white/10" />
                            <span className="text-caution/80">Sample listing</span>
                        </>
                    )}
                </div>
            </div>
        </div>

        {/* Trailing Data Block */}
        <div className="flex w-full flex-shrink-0 items-center justify-between gap-3 sm:w-auto sm:justify-start sm:gap-6">
            {moderationStatus && (
                <div className={`text-[10px] uppercase ${statusTone}`}>
                    {moderationStatus}
                </div>
            )}

            <div className="text-right">
                <div className="font-mono text-lg font-semibold text-aurora">{price}</div>
            </div>

            <svg className="h-4 w-4 flex-shrink-0 text-starlight/30 transition group-hover:text-aurora" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
        </div>
    </div>
  );
}
