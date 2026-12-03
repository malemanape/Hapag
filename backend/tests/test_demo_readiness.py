"""Targeted regressions for the final demonstration patch."""

import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.models import FoodCategory, ListingChannel, ListingStatus
from app.schemas.listing import ListingOut, ListingUpdate
from app.schemas.order import CheckoutIn
from app.services.orders import checkout
from app.services.search import listing_query


@pytest.mark.parametrize(
    "field",
    [
        "name",
        "originalPrice",
        "discountedPrice",
        "quantity",
        "expiresAt",
        "pickupLocation",
        "allowsPickup",
    ],
)
def test_listing_update_does_not_accept_null_required_columns(field):
    with pytest.raises(ValidationError):
        ListingUpdate.model_validate({field: None})


def test_listing_update_allows_clearing_optional_delivery_fee():
    assert ListingUpdate(deliveryFee=None).model_dump(exclude_unset=True) == {"delivery_fee": None}


def test_listing_output_public_shop_fields_without_private_contact():
    shop = SimpleNamespace(
        business_name="Test Shop",
        business_type="Bakery",
        business_address="Baguio",
        description="Fresh bread",
        logo_url="https://example.com/logo.webp",
        contact_phone="private",
    )
    now = datetime.now(timezone.utc)
    listing = SimpleNamespace(
        id=uuid4(),
        seller_id=uuid4(),
        seller=SimpleNamespace(seller_profile=shop),
        name="Bread",
        description="Fresh bread",
        category=FoodCategory.bread,
        art=None,
        image_url=None,
        original_price=Decimal("100"),
        discounted_price=Decimal("50"),
        quantity_available=10,
        original_quantity=10,
        expires_at=now + timedelta(days=1),
        pickup_location="Baguio",
        allows_pickup=True,
        allows_delivery=False,
        delivery_fee=None,
        channel=ListingChannel.marketplace,
        status=ListingStatus.active,
        flagged=False,
        created_at=now,
    )
    data = ListingOut.from_model(listing).model_dump(by_alias=True)
    assert data["shopLogoUrl"] == shop.logo_url and data["shopAddress"] == "Baguio"
    assert "contactPhone" not in data and "private" not in str(data)


def test_checkout_rejects_duplicate_lines_exceeding_limit_before_database_access():
    id = uuid4()
    data = CheckoutIn(items=[{"listingId": id, "quantity": 60}, {"listingId": id, "quantity": 60}])
    with pytest.raises(HTTPException) as exc:
        asyncio.run(checkout(None, None, data))
    assert exc.value.status_code == 422


def test_public_search_only_includes_stock_and_active_sellers():
    sql = str(listing_query(channels=(ListingChannel.marketplace,)))
    assert "listings.quantity_available >" in sql
    assert "users.status =" in sql
