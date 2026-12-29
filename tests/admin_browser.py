"""Run after the seeded site suite against the disposable CI server."""
import json
import os
import subprocess
from playwright.sync_api import sync_playwright, expect

HOST = "http://127.0.0.1:3317"
API = HOST + "/api/admin/overview"


def fixture(*args):
    return subprocess.check_output(["node", "tests/admin-fixture.cjs", *args], text=True)


def role(action, key, *flags, success=True):
    result = subprocess.run(["node", "scripts/admin-role.mjs", action, key, *flags],
                            capture_output=True, text=True, timeout=15)
    assert (result.returncode == 0) == success, result.stderr


def login(page, user):
    page.goto(HOST + "/login")
    page.get_by_placeholder("you@example.com").fill(user["email"])
    page.get_by_placeholder("Enter password").fill(user["password"])
    page.locator("button[type=submit]").click()
    page.wait_for_url("**/dashboard")


def overview(api, expected):
    response = api.get(API)
    assert response.status == expected, response.status
    assert "no-store" in response.headers["cache-control"]
    body = response.json()
    if expected == 200:
        assert set(body) == {"accounts", "activeListings", "inquiries"}
        assert all(type(value) is int and value >= 0 for value in body.values())
    else:
        assert set(body) == {"error"}


def check(page, user):
    api = page.context.request
    key = user["id"]
    overview(api, 401)
    page.goto(HOST + "/admin")
    expect(page).to_have_url(HOST + "/login")
    print("PASS guest redirect and private API response")
    role("grant", key, "--apply", success=False)
    login(page, user)
    overview(api, 403)
    assert page.goto(HOST + "/admin").status == 404
    assert api.patch(HOST + "/api/profile", data={
        "name": "Example", "phone": "9876543210", "role": "ADMIN"}).status == 400
    assert api.get(HOST + "/api/auth/session").json()["user"]["role"] == "USER"
    print("PASS default user denied and unverified grant refused")
    fixture("verify", key)
    csrf = api.get(HOST + "/api/auth/csrf").json()["csrfToken"]
    session = api.post(HOST + "/api/auth/session", data={
        "csrfToken": csrf, "data": {"user": {"role": "ADMIN", "verified": True}},
    })
    assert session.ok and session.json()["user"]["role"] == "USER"
    overview(api, 403)
    print("PASS session updates keep the database role")
    role("grant", key)
    overview(api, 403)
    role("grant", key, "--apply")
    role("grant", key, "--apply", success=False)
    overview(api, 401)
    print("PASS preview leaves role unchanged and grant invalidates prior session")
    login(page, user)
    overview(api, 200)
    page.goto(HOST + "/")
    page.get_by_label("Open menu").click()
    page.get_by_role("link", name="Administration").click()
    expect(page.get_by_role("heading", name="Platform overview")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    expect(page.locator('meta[name="robots"]')).to_have_attribute("content", "noindex, nofollow")
    page.set_viewport_size({"width": 1366, "height": 900})
    page.get_by_role("button", name="Account menu").click()
    expect(page.get_by_role("menuitem", name="Administration")).to_be_visible()
    print("PASS read-only admin totals and mobile and desktop navigation")
    assert api.post(API, data={}).status == 405
    assert api.patch(HOST + "/api/properties/" + user["listing"], data={"status": "SOLD"}).status == 403
    print("PASS administration does not override listing ownership")
    role("revoke", key, "--apply")
    overview(api, 401)
    login(page, user)
    overview(api, 403)
    assert page.goto(HOST + "/admin").status == 404
    print("PASS revocation invalidates session and fresh login has no admin access")


if __name__ == "__main__":
    account = json.loads(fixture("create"))
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROME"))
            check(browser.new_page(viewport={"width": 390, "height": 844}), account)
            browser.close()
    finally:
        fixture("remove", account["id"])
