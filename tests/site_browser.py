"""Run with Python Playwright against a disposable, demo-seeded production build.

Set AUDIT_DISPOSABLE=yes only for an isolated test database. Start Next at
127.0.0.1:3317. Optionally set CHROME to a local Chromium executable.
"""
import os
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

HOST = "http://127.0.0.1:3317"


def check_pages(page):
    for slug in "about careers press blog guides help terms privacy cookies".split():
        url = HOST + "/" + slug
        assert page.goto(url).status == 200
        title = page.locator("article h1").inner_text()
        assert title and title in page.title()
        expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", url)
        expect(page.locator(f'footer a[href="/{slug}"]')).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        print("PASS", slug, "metadata, footer and mobile width")
    page.get_by_label("Open menu").click()
    page.keyboard.press("Escape")
    expect(page.get_by_label("Open menu")).to_be_visible()
    assert page.goto(HOST + "/unknown-page").status == 404
    print("PASS mobile menu and unknown page")


def check_dashboard(page):
    page.goto(HOST + "/login")
    page.get_by_placeholder("you@example.com").fill("seller1@propfinder.com")
    page.get_by_placeholder("Enter password").fill("password123")
    page.route("**/api/properties/my-listings", lambda route: route.fulfill(status=503), times=1)
    page.locator("button[type=submit]").click()
    page.wait_for_url("**/dashboard")
    page.get_by_role("button", name="Retry", exact=True).click()
    status = page.get_by_label("Listing status")
    status.select_option("SOLD")
    expect(page.get_by_text("No listings match this status.")).to_be_visible()
    status.select_option("ACTIVE")
    actions = page.get_by_role("button", name="Actions for").first
    actions.click()
    expect(actions).to_have_attribute("aria-expanded", "true")
    page.keyboard.press("Escape")
    expect(actions).to_have_attribute("aria-expanded", "false")
    print("PASS dashboard retry, filters and keyboard dismissal")


def check_listing(page, api, listing):
    key = listing["id"]
    url = HOST + "/property/" + key
    path = HOST + "/api/properties/" + key
    assert listing["title"] in api.get(url).text()
    assert api.get(path + "?preview=1").json()["views"] == 0
    with page.expect_response(path + "/view") as counter:
        assert page.goto(HOST + "/properties/" + key).status == 200
    assert counter.value.status == 204
    assert api.get(path + "?preview=1").json()["views"] == 1
    print("PASS only mounted pages count views during rendering")
    expect(page.locator('link[rel="canonical"]')).to_have_attribute("href", url)
    page.get_by_label("Share property").click()
    expect(page.get_by_text("Link copied")).to_be_visible()
    assert page.evaluate("navigator.clipboard.readText()") == url
    print("PASS server rendering, canonical URL and clipboard sharing")
    page.get_by_role("region", name="Property photos").press("ArrowRight")
    expect(page.get_by_label("Show photo 2")).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Message", exact=True).click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_be_hidden()
    print("PASS gallery and contact dialog")
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value: undefined})")
    page.get_by_label("Share property").click()
    expect(page.get_by_label("Property link")).to_have_value(url)
    print("PASS manual sharing without clipboard access")
    assert api.patch(path, data={"status": "SOLD"}).ok
    page.goto(url)
    expect(page.get_by_role("button", name="Message")).to_have_count(0)
    lead = dict(name="Test", phone="9876543210", email="test@example.org")
    assert api.post(HOST + "/api/leads/" + key, data=lead).status == 409
    print("PASS sold listing contact restrictions")
    assert api.delete(path).ok
    assert api.post(path + "/view").status == 404
    assert api.get(url).status == 404
    print("PASS deleted listing and view counter return 404")


if __name__ == "__main__":
    if os.getenv("AUDIT_DISPOSABLE") != "yes":
        raise SystemExit("Use a disposable demo database only.")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME"))
        context = browser.new_context(viewport={"width": 390, "height": 844},
                                      permissions=["clipboard-read", "clipboard-write"])
        page = context.new_page()
        page.set_default_timeout(15000)
        check_pages(page)
        check_dashboard(page)
        response = context.request.post(HOST + "/api/properties", data=dict(
            type="FLAT", listingFor="SALE", title="Gallery " + uuid4().hex[:8],
            description="Gallery test listing", city="Delhi", locality="Park", price=100000,
            details=dict(bedrooms=2, bathrooms=1), images=["/images/prop_1.jpg", "/images/prop_2.jpg"]))
        assert response.status == 201
        check_listing(page, context.request, response.json())
        browser.close()
