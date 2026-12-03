"""Listing queries shared by routers."""

import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import lazyload

from app.core.config import get_settings
from app.models import Listing, ListingChannel
from app.services.eligibility import listing_problems


async def get_listing_or_404(db: AsyncSession, listing_id: uuid.UUID) -> Listing:
    """Load a listing with its seller and shop name, ready for ListingOut."""
    result = await db.execute(
        select(Listing).where(Listing.id == listing_id).execution_options(populate_existing=True)
    )
    listing = result.unique().scalar_one_or_none()
    if listing is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This listing no longer exists.")
    return listing


async def lock_listings(db: AsyncSession, ids: list[uuid.UUID]) -> dict[uuid.UUID, Listing]:
    """Lock the listing rows (SELECT ... FOR UPDATE) and return them with fresh values.

    Rows are always locked in id order, so two requests can never wait on each other.
    """
    stmt = (
        select(Listing)
        .options(lazyload("*"))  # no joins in a locking query
        .where(Listing.id.in_(ids))
        .order_by(Listing.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    return {listing.id: listing for listing in (await db.execute(stmt)).scalars()}


def ensure_eligible(listing: Listing) -> None:
    settings = get_settings()
    # SQLAlchemy column defaults are assigned during flush, not construction.
    # Only an explicitly selected surplus channel can bypass the marketplace range.
    marketplace = listing.channel not in (ListingChannel.partner_offer, ListingChannel.donation)
    problems = listing_problems(
        original_price=listing.original_price,
        discounted_price=listing.discounted_price,
        quantity=max(listing.quantity_available, 1),
        expires_at=listing.expires_at,
        min_discount_percent=settings.min_discount_percent if marketplace else 0,
        max_discount_percent=settings.max_discount_percent if marketplace else 100,
    )
    if listing.channel == ListingChannel.donation and listing.discounted_price != 0:
        problems.append("Donations must remain free.")
    if listing.channel == ListingChannel.partner_offer and listing.discounted_price <= 0:
        problems.append("A free offer is a donation. Choose donation instead.")
    if problems:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, problems)
