"""Run with Python Playwright against a disposable, demo-seeded production build.

Set AUDIT_DISPOSABLE=yes only for an isolated test database. Start Next at
127.0.0.1:3317. Optionally set CHROME to a local Chromium executable.
"""
import json
import os
from xml.etree import ElementTree
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

HOST = "http://127.0.0.1:3317"


def check_response_policy(api):
    for route in ["/", "/login", "/about", "/api/saved-properties"]:
        response = api.get(HOST + route)
        assert response.ok, route
        headers = response.headers
        assert "x-powered-by" not in headers
        assert headers["x-content-type-options"] == "nosniff"
        assert headers["referrer-policy"] == "strict-origin-when-cross-origin"
        policy = headers["content-security-policy"]
        for directive in ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"]:
            assert directive in policy, (route, directive)
    print("PASS browser response policy on public, account and API routes")


def sitemap_urls(api):
    response = api.get(HOST + "/sitemap.xml")
    assert response.ok
    root = ElementTree.fromstring(response.body())
    return [loc.text for loc in root.findall("{*}url/{*}loc")]


def check_home(page, api):
    robots = api.get(HOST + "/robots.txt").text()
    assert "Sitemap: " + HOST + "/sitemap.xml" in robots and "Disallow: /api/" in robots
    urls = sitemap_urls(api)
    assert len(urls) == len(set(urls))
    assert HOST + "/" in urls and HOST + "/search" in urls
    assert all(url.startswith(HOST + "/property/") or url.removeprefix(HOST + "/") in
               ["", "search", "about", "careers", "press", "blog", "guides", "help", "terms", "privacy", "cookies"]
               for url in urls)
    print("PASS public sitemap and robots discovery")
    page.route("**/api/properties?*", lambda route: route.fulfill(status=503, json={}), times=1)
    page.goto(HOST + "/")
    expect(page.locator('link[rel="canonical"]')).to_have_js_property("href", HOST + "/")
    page.keyboard.press("Tab")
    expect(page.get_by_text("Skip to content")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("main")).to_be_focused()
    page.locator("#featured").get_by_role("button", name="Try again").click()
    expect(page.locator("#featured .property-card").first).to_be_visible()
    print("PASS skip link and featured listings retry")
    page.goto(HOST + "/")
    expect(page.locator("#featured .property-card").first).to_be_attached()
    size = page.evaluate("""performance.getEntriesByType('resource')
        .filter(r => r.initiatorType === 'script' && r.name.includes('/_next/static/'))
        .reduce((total, r) => total + r.decodedBodySize, 0)""")
    assert 0 < size < 700_000, size
    expect(page.locator("img.hero-photo")).to_have_attribute("fetchpriority", "high")
    print("PASS homepage decoded JavaScript budget", size)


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
    expect(page.get_by_label("Open menu")).to_be_focused()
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
    schema = json.loads(page.locator('script[type="application/ld+json"]').text_content())
    assert schema["url"] == url and schema["offers"]["priceSpecification"]["price"] == 100000
    assert url in sitemap_urls(api)
    print("PASS active offer metadata and sitemap inclusion")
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
    expect(page.locator('script[type="application/ld+json"]')).to_have_count(0)
    assert url not in sitemap_urls(api)
    print("PASS sold listing leaves sitemap and offer markup")
    lead = dict(name="Test", phone="9876543210", email="test@example.org")
    assert api.post(HOST + "/api/leads/" + key, data=lead).status == 409
    print("PASS sold listing contact restrictions")
    assert api.delete(path).ok
    assert api.post(path + "/view").status == 404
    assert api.get(url).status == 404
    print("PASS deleted listing and view counter return 404")


def check_account(page, api, guest):
    page.goto(HOST + "/dashboard")
    page.get_by_role("navigation", name="My account").get_by_text("Profile").click()
    page.get_by_role("button", name="Edit profile").click()
    page.get_by_label("Full name").fill("Test Seller")
    page.get_by_label("Phone number").fill("9876543210")
    page.get_by_role("button", name="Save profile").click()
    expect(page.get_by_text("Profile saved.", exact=True)).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Test Seller")).to_be_visible()
    page.get_by_text("Account security", exact=True).click()
    expect(page.get_by_label("Current password")).to_be_visible()
    print("PASS profile persists, security controls available")

    properties = api.get(HOST + "/api/properties").json()["properties"]
    for item in properties:
        assert api.post(HOST + "/api/saved-properties", data={"propertyId": item["id"]}).ok
    for endpoint in ["/api/properties/my-listings", "/api/leads/received", "/api/saved-properties"]:
        response = api.get(HOST + endpoint)
        assert response.ok and "no-store" in response.headers.get("cache-control", ""), endpoint
    print("PASS private account responses prevent caching")
    page.goto(HOST + "/saved")
    choices = page.get_by_role("checkbox", name="Compare")
    expect(choices).to_have_count(4)
    for i in range(3):
        choices.nth(i).check()
    expect(choices.last).to_be_disabled()
    expect(page.locator("table thead a")).to_have_count(3)
    page.get_by_text("Clear selection").click()
    expect(page.locator("table")).to_have_count(0)
    print("PASS comparison limit and reset")

    url = HOST + "/api/leads/" + properties[0]["id"]
    contact = dict(name="Test Seller", email="seller1@propfinder.com", phone="9876543210")
    assert guest.post(url, data=dict(**contact, message="Guest only")).status == 201
    assert api.post(url, data=dict(**contact, message="My private inquiry")).status == 201
    page.goto(HOST + "/inquiries")
    expect(page.get_by_text("My private inquiry")).to_be_visible()
    expect(page.get_by_text("Guest only")).to_have_count(0)
    print("PASS sent inquiries exclude guest records with matching email")
    for route in ["/profile", "/inquiries"]:
        assert guest.get(HOST + route).url.endswith("/login")
    print("PASS guest account redirects")

    for width in [360, 768, 1366]:
        page.set_viewport_size({"width": width, "height": 820})
        for route in ["/", "/profile", "/dashboard", "/inquiries", "/saved", "/search", "/post"]:
            page.goto(HOST + route)
            if route == "/profile":
                page.get_by_text("Account security", exact=True).click()
            if route == "/search":
                page.get_by_role("button", name="Filters", exact=True).first.click()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, route)
        print("PASS layout at", width)

    page.goto(HOST + "/search")
    expect(page.get_by_label("City", exact=True).locator("option")).to_have_text(["All Cities", "Noida"])
    page.get_by_role("button", name="Account menu").click()
    page.get_by_role("menuitem", name="My profile").click()
    expect(page.get_by_role("heading", name="My profile")).to_be_visible()
    print("PASS inventory city filter and desktop profile navigation")

    page.emulate_media(reduced_motion="reduce")
    page.goto(HOST + "/")
    page.get_by_label("Next scene").click()
    expect(page.locator("img.hero-photo")).to_have_css("animation-name", "none")
    expect(page.get_by_text("Light-filled apartment")).to_be_attached()
    page.get_by_role("search").get_by_role("button", name="Rent").click()
    page.get_by_role("search").get_by_role("button", name="Search properties").click()
    page.wait_for_url("**/search?type=Rent")
    print("PASS reduced motion, photography controls and rental search")


def check_reliability(page, api, guest):
    listing = api.get(HOST + "/api/properties/my-listings").json()["properties"][0]
    key = listing["id"]
    before = api.get(HOST + "/api/saved-properties").json()["savedIds"]
    statuses = page.evaluate("""async id => Promise.all([0, 1].map(async () => {
        const response = await fetch('/api/saved-properties', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({propertyId: id})
        });
        return response.status;
    }))""", key)
    assert sorted(statuses) == [200, 201], statuses
    assert set(before) == set(api.get(HOST + "/api/saved-properties").json()["savedIds"])
    print("PASS concurrent saves serialize without losing a toggle")

    path = HOST + "/api/properties/" + key
    assert guest.patch(path, data={"title": "Changed title"}).status == 401
    assert guest.delete(path).status == 401
    assert guest.post(HOST + "/api/upload", data={}).status == 401
    assert api.patch(path, data={"images": ["https://res.cloudinary.com/test/image/upload/unknown.jpg"]}).status == 403
    assert api.get(path + "?preview=1").json()["images"] == listing["images"]
    print("PASS listing mutations require authentication and owned uploads")

    url = HOST + "/api/leads/" + key
    body = dict(name="Limit test", phone="9876543210", email="limit@example.test")
    assert guest.post(url, data=dict(**body, message="x" * 2001)).status == 400
    for _ in range(12):
        assert guest.post(url, data=body).status == 201
    limited = guest.post(url, data=body)
    assert limited.status == 429 and limited.headers.get("retry-after") == "900"
    assert guest.post(url, data={**body, "email": "second@example.test"}).status == 201
    print("PASS guest inquiry limits and independent senders")


if __name__ == "__main__":
    if os.getenv("AUDIT_DISPOSABLE") != "yes":
        raise SystemExit("Use a disposable demo database only.")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME"))
        context = browser.new_context(viewport={"width": 390, "height": 844},
                                      permissions=["clipboard-read", "clipboard-write"])
        page = context.new_page()
        page.set_default_timeout(15000)
        check_response_policy(context.request)
        check_home(page, context.request)
        check_pages(page)
        check_dashboard(page)
        response = context.request.post(HOST + "/api/properties", data=dict(
            type="FLAT", listingFor="SALE", title="Gallery " + uuid4().hex[:8],
            description="Gallery test listing", city="Delhi", locality="Park", price=100000,
            details=dict(bedrooms=2, bathrooms=1), images=["/images/prop_1.jpg", "/images/prop_2.jpg"]))
        assert response.status == 201
        check_listing(page, context.request, response.json())
        guest = playwright.request.new_context()
        check_account(page, context.request, guest)
        check_reliability(page, context.request, guest)
        guest.dispose()
        browser.close()
