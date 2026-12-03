"""Regression tests for channel eligibility before flush and Philippine receipts."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.models import FulfillmentType, Listing, ListingChannel, OrderStatus, OrderType
from app.services.listings import ensure_eligible
from app.services.receipts import render


def listing(price, channel=None):
    return Listing(
        original_price=Decimal("120"),
        discounted_price=Decimal(price),
        quantity_available=10,
        expires_at=datetime.now(timezone.utc) + timedelta(days=1),
        channel=channel,
    )


@pytest.mark.parametrize("channel", [None, ListingChannel.marketplace])
def test_marketplace_rejects_92_percent_discount_before_and_after_flush(channel):
    with pytest.raises(HTTPException) as error:
        ensure_eligible(listing("10", channel))
    assert error.value.status_code == 422
    assert "90%" in str(error.value.detail)
    ensure_eligible(listing("12", channel))


def test_donation_and_partner_prices_have_distinct_rules():
    ensure_eligible(listing("0", ListingChannel.donation))
    ensure_eligible(listing("3", ListingChannel.partner_offer))
    with pytest.raises(HTTPException):
        ensure_eligible(listing("1", ListingChannel.donation))
    with pytest.raises(HTTPException):
        ensure_eligible(listing("0", ListingChannel.partner_offer))


def test_receipt_hapag_brand_philippine_time_and_escaped_content():
    order = SimpleNamespace(
        listing=SimpleNamespace(seller=None, name="<b>Food</b>", pickup_location="Baguio"),
        quantity=2,
        original_unit_price=Decimal("100"),
        unit_price=Decimal("20"),
        total=Decimal("40"),
        pickup_code="TEST01",
        order_type=OrderType.sale,
        fulfillment_type=FulfillmentType.pickup,
        status=OrderStatus.picked_up,
        delivery_fee=None,
        payment=None,
        created_at=datetime(2026, 12, 2, 17, 30, tzinfo=timezone.utc),
    )
    html = render(order, SimpleNamespace(username="test"))
    assert "Hapag receipt" in html and "SecondServe receipt" not in html
    assert "Dec 03, 2026 01:30 AM PHT" in html
    assert "&lt;b&gt;Food&lt;/b&gt;" in html and "<b>Food</b>" not in html
    assert "₱40.00" in html and "₱160.00" in html
