"""Tests of which answers the API says may be kept, and given to other people."""

import pytest
from fastapi import Request
from fastapi.testclient import TestClient
from helpers import ALICE, API, PROJECT, STUDY, SignIn, make_records
from pydantic import SecretStr

from protolims_api.caching import cache_control
from protolims_api.config import get_settings
from protolims_api.main import app
from protolims_api.routers import projects

SHARED = "public, max-age=0, s-maxage=3600"
NOT_KEPT = "no-store"

PROJECTS = f"{API}/projects"
# A list and two records.
KEPT = [PROJECTS, PROJECT, f"{STUDY}/samples"]


@pytest.fixture
def records(client: TestClient) -> None:
    make_records(client)


@pytest.fixture
def locked(records: None, monkeypatch: pytest.MonkeyPatch) -> None:
    """A public, read-only site with some records, as protolims.org is."""
    monkeypatch.setattr(get_settings(), "read_only", True)


@pytest.fixture
def visitor(anonymous: TestClient) -> TestClient:
    anonymous.cookies.clear()
    return anonymous


def kept(client: TestClient, url: str, headers: dict[str, str] | None = None) -> tuple[int, str]:
    response = client.get(url, headers=headers, follow_redirects=False)
    return response.status_code, response.headers["cache-control"]


@pytest.mark.usefixtures("locked")
@pytest.mark.parametrize("url", KEPT)
def test_what_a_visitor_reads_on_a_locked_public_site_may_be_kept(
    visitor: TestClient, url: str
) -> None:
    assert kept(visitor, url) == (200, SHARED)
    assert kept(visitor, url, {"Cookie": "theme=dark"}) == (200, SHARED)


@pytest.mark.usefixtures("records")
@pytest.mark.parametrize("url", KEPT)
def test_nothing_is_kept_while_the_site_can_be_changed(visitor: TestClient, url: str) -> None:
    assert kept(visitor, url) == (200, NOT_KEPT)


@pytest.mark.usefixtures("locked", "private")
@pytest.mark.parametrize("url", KEPT)
def test_a_private_site_keeps_nothing_for_visitors(visitor: TestClient, url: str) -> None:
    assert kept(visitor, url) == (401, NOT_KEPT)


@pytest.mark.usefixtures("locked")
@pytest.mark.parametrize(
    "headers",
    [
        {"Cookie": "protolims_session=nonsense"},
        {"Cookie": "protolims_session="},
        {"Cookie": "theme=dark; protolims_session=nonsense"},
        {"Authorization": "Basic nonsense"},
        {"Authorization": ""},
    ],
)
def test_any_sign_of_signing_in_stops_an_answer_being_kept(
    visitor: TestClient, headers: dict[str, str]
) -> None:
    for url in KEPT:
        assert kept(visitor, url, headers) == (200, NOT_KEPT)


def test_what_a_signed_in_person_reads_is_not_kept(
    client: TestClient,
    visitor: TestClient,
    sign_in_as: SignIn,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    make_records(client)
    alice = sign_in_as(ALICE)
    token = client.post(f"{API}/auth/me/tokens", json={"name": "x"}).json()["token"]
    monkeypatch.setattr(get_settings(), "read_only", True)

    for url in KEPT:
        assert kept(visitor, url, alice) == (200, NOT_KEPT)
        assert kept(visitor, url, {"Authorization": f"Bearer {token}"}) == (200, NOT_KEPT)
        assert kept(visitor, url, {"Authorization": "Bearer nonsense"}) == (401, NOT_KEPT)


@pytest.mark.usefixtures("locked")
@pytest.mark.parametrize(
    ("url", "status"),
    [
        (f"{PROJECTS}/NOPE", 404),
        (f"{API}/nothing", 404),
        (f"{PROJECTS}/", 307),
        (f"{PROJECTS}?limit=0", 422),
        (f"{API}/users", 401),
    ],
)
def test_errors_and_redirects_are_not_kept(visitor: TestClient, url: str, status: int) -> None:
    assert kept(visitor, url) == (status, NOT_KEPT)


@pytest.mark.usefixtures("locked")
@pytest.mark.parametrize("url", [f"{API}/auth/me", f"{API}/%61uth/me"])
def test_who_is_signed_in_is_never_kept(visitor: TestClient, url: str) -> None:
    response = visitor.get(url)
    assert response.json()["read_only"] is True
    assert response.headers["cache-control"] == NOT_KEPT


@pytest.mark.usefixtures("locked")
def test_only_reading_with_get_is_kept(visitor: TestClient) -> None:
    for method, status in [("HEAD", 405), ("POST", 423), ("DELETE", 423)]:
        response = visitor.request(method, PROJECTS)
        assert (response.status_code, response.headers["cache-control"]) == (status, NOT_KEPT)


@pytest.mark.usefixtures("locked")
def test_a_request_without_the_proxy_key_is_refused_and_not_kept(
    visitor: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "proxy_key", SecretStr("key"))
    assert kept(visitor, PROJECTS) == (403, NOT_KEPT)


@pytest.mark.usefixtures("locked")
def test_an_unexpected_error_is_not_kept_and_is_still_raised(
    visitor: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*_: object) -> None:
        raise RuntimeError("Something broke")

    monkeypatch.setattr(projects, "visible_projects", fail)

    # The test client raises what the server would log.
    with pytest.raises(RuntimeError, match="Something broke"):
        visitor.get(PROJECTS)
    response = TestClient(app, raise_server_exceptions=False).get(PROJECTS)

    assert (response.status_code, response.text) == (500, "Internal Server Error")
    assert response.headers["cache-control"] == NOT_KEPT


@pytest.mark.usefixtures("locked")
def test_unknown_query_parameters_change_nothing(visitor: TestClient) -> None:
    """The website and the deploys' checks add their own, to get a fresh answer."""
    plain = visitor.get(f"{PROJECTS}?limit=1")
    extra = visitor.get(f"{PROJECTS}?limit=1&check=web-1-1&site_version=abc")

    assert (extra.status_code, extra.json()) == (200, plain.json())
    assert extra.headers["cache-control"] == SHARED


@pytest.mark.parametrize(
    ("method", "path", "status", "public_read", "read_only", "expected"),
    [
        ("GET", PROJECTS, 200, True, True, SHARED),
        ("HEAD", PROJECTS, 200, True, True, NOT_KEPT),
        ("GET", PROJECTS, 201, True, True, NOT_KEPT),
        ("GET", f"{API}/auth/me", 200, True, True, NOT_KEPT),
        ("GET", PROJECTS, 200, False, True, NOT_KEPT),
        ("GET", PROJECTS, 200, True, False, NOT_KEPT),
    ],
)
def test_every_condition_is_needed_for_an_answer_to_be_kept(
    monkeypatch: pytest.MonkeyPatch,
    method: str,
    path: str,
    status: int,
    public_read: bool,
    read_only: bool,
    expected: str,
) -> None:
    monkeypatch.setattr(get_settings(), "public_read", public_read)
    monkeypatch.setattr(get_settings(), "read_only", read_only)
    request = Request({"type": "http", "method": method, "path": path, "headers": []})

    assert cache_control(request, status) == expected
