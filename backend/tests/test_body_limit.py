"""Tests of the limits on the size of a request's body."""

import json
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from functools import partial
from itertools import repeat
from typing import Any

import pytest
from fastapi.testclient import TestClient
from helpers import ALICE, API, PROJECT, STUDY, SignIn, make_records
from starlette.types import Message, Scope

from protolims_api.body_limit import MAX_BODY_BYTES, MAX_IMPORT_BODY_BYTES
from protolims_api.config import get_settings
from protolims_api.main import PROXY_KEY_HEADER, app

IMPORT = f"{STUDY}/import"
PIECE = 100_000
TOO_LARGE = {"detail": "This request is too large: the most that can be sent here is 1 MB."}
IMPORT_TOO_LARGE = {"detail": "This request is too large: the most that can be sent here is 5 MB."}
SIGN_IN = {"detail": "Please sign in to do this"}


@dataclass
class Reply:
    status: int
    body: Any
    # How much of the request's body the app asked for, in bytes.
    read: int


def send(
    client: TestClient,
    url: str,
    pieces: Iterable[bytes],
    headers: dict[str, str] | None = None,
) -> Reply:
    """POST a body to the app a piece at a time, with exactly these headers. The test client
    can't do this: it joins the pieces together, and always says how long the whole is."""
    all_headers = {"content-type": "application/json", **(headers or {})}
    scope: Scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "server": ("testserver", 80),
        "client": ("testclient", 50000),
        "root_path": "",
        "path": url,
        "raw_path": url.encode(),
        "query_string": b"",
        "headers": [(name.lower().encode(), value.encode()) for name, value in all_headers.items()],
    }
    unsent = iter(pieces)
    sent: list[Message] = []
    read = 0

    async def receive() -> Message:
        nonlocal read
        piece = next(unsent, None)
        if piece is None:
            return {"type": "http.request", "body": b"", "more_body": False}
        read += len(piece)
        return {"type": "http.request", "body": piece, "more_body": True}

    async def collect(message: Message) -> None:
        sent.append(message)

    assert client.portal is not None
    client.portal.call(partial(app, scope, receive, collect))
    body = b"".join(message.get("body", b"") for message in sent[1:])
    return Reply(sent[0]["status"], json.loads(body), read)


def in_pieces(body: bytes) -> list[bytes]:
    return [body[start : start + PIECE] for start in range(0, len(body), PIECE)]


def padded(data: dict[str, Any], size: int) -> bytes:
    """A JSON body of exactly this many bytes."""
    body = json.dumps(data).encode()
    return body + b" " * (size - len(body))


def not_to_be_read() -> Iterator[bytes]:
    """A body that fails if any of it is asked for, so the request can't get the right answer."""
    raise AssertionError("The body was read")
    yield b""


def signed_in(client: TestClient) -> dict[str, str]:
    return {"cookie": client.headers["cookie"]}


PROJECTS = f"{API}/projects"
NEW_PROJECT = {"code": "P1", "name": "P1"}
DRY_RUN = {"source": "test", "dry_run": True}


@pytest.mark.parametrize("in_one_go", [True, False])
def test_a_body_up_to_the_limit_is_read(client: TestClient, in_one_go: bool) -> None:
    body = padded(NEW_PROJECT, MAX_BODY_BYTES)
    if in_one_go:
        headers = {"content-type": "application/json"}
        assert client.post(PROJECTS, content=body, headers=headers).status_code == 201
    else:
        assert send(client, PROJECTS, in_pieces(body), signed_in(client)).status == 201


def test_a_body_over_the_limit_is_refused(client: TestClient) -> None:
    body = padded(NEW_PROJECT, MAX_BODY_BYTES + 1)
    response = client.post(PROJECTS, content=body, headers={"content-type": "application/json"})
    assert (response.status_code, response.json()) == (413, TOO_LARGE)
    assert client.get(PROJECTS).json()["total"] == 0


def test_a_body_that_says_it_is_too_large_is_not_read(client: TestClient) -> None:
    headers = signed_in(client) | {"content-length": str(MAX_BODY_BYTES + 1)}
    reply = send(client, PROJECTS, not_to_be_read(), headers)
    assert (reply.status, reply.body) == (413, TOO_LARGE)


@pytest.mark.parametrize("declared", [None, "10", "lots"])
def test_what_arrives_is_counted_whatever_the_request_says(
    client: TestClient, declared: str | None
) -> None:
    headers = signed_in(client)
    if declared is not None:
        headers["content-length"] = declared
    # Far more than the limit, of which no more than one piece over it is read.
    reply = send(client, PROJECTS, repeat(b" " * PIECE, 100), headers)
    assert (reply.status, reply.body) == (413, TOO_LARGE)
    assert reply.read <= MAX_BODY_BYTES + PIECE


def test_an_import_may_be_larger_than_other_requests(client: TestClient) -> None:
    make_records(client)
    body = padded(DRY_RUN, MAX_IMPORT_BODY_BYTES)
    headers = {"content-type": "application/json"}
    assert client.post(IMPORT, content=body, headers=headers).status_code == 200
    assert send(client, IMPORT, in_pieces(body), signed_in(client)).status == 200


def test_an_import_over_its_limit_is_refused(client: TestClient) -> None:
    make_records(client)
    body = padded(DRY_RUN, MAX_IMPORT_BODY_BYTES + 1)
    response = client.post(IMPORT, content=body, headers={"content-type": "application/json"})
    assert (response.status_code, response.json()) == (413, IMPORT_TOO_LARGE)

    reply = send(client, IMPORT, in_pieces(body), signed_in(client))
    assert (reply.status, reply.body) == (413, IMPORT_TOO_LARGE)


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"content-length": str(100 * MAX_IMPORT_BODY_BYTES)},
        {"cookie": "protolims_session=made-up"},
    ],
)
def test_nothing_of_an_import_is_read_from_someone_not_signed_in(
    client: TestClient, headers: dict[str, str]
) -> None:
    make_records(client)
    for url in (IMPORT, f"{API}/projects/NONE/studies/NONE/import"):
        reply = send(client, url, not_to_be_read(), headers)
        assert (reply.status, reply.body) == (401, SIGN_IN)


@pytest.mark.parametrize(
    "body",
    [b"not JSON", b"{}", b" " * (MAX_IMPORT_BODY_BYTES + 1)],
    ids=["not JSON", "invalid", "too large"],
)
def test_an_import_from_someone_not_signed_in_answers_401_whatever_it_holds(
    anonymous: TestClient, body: bytes
) -> None:
    response = anonymous.post(IMPORT, content=body, headers={"content-type": "application/json"})
    assert (response.status_code, response.json()) == (401, SIGN_IN)


def test_an_import_with_a_bad_token_is_told_so_without_being_read(client: TestClient) -> None:
    headers = {"authorization": "Bearer plt_made-up"}
    reply = send(client, IMPORT, not_to_be_read(), headers)
    assert reply.status == 401
    assert reply.body["detail"].startswith("This API token isn't valid")


def test_an_import_without_the_role_is_still_refused(
    client: TestClient, sign_in_as: SignIn, monkeypatch: pytest.MonkeyPatch
) -> None:
    make_records(client)
    client.put(f"{PROJECT}/members/{ALICE}", json={"role": "viewer"})
    alice = sign_in_as(ALICE)
    assert client.post(IMPORT, json=DRY_RUN, headers=alice).status_code == 403

    monkeypatch.setattr(get_settings(), "public_read", False)
    client.delete(f"{PROJECT}/members/{ALICE}")
    assert client.post(IMPORT, json=DRY_RUN, headers=alice).status_code == 404


def test_the_proxy_key_is_checked_before_the_size(
    anonymous: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PROTOLIMS_PROXY_KEY", "test-proxy-key")
    get_settings.cache_clear()
    try:
        headers = {"content-length": str(MAX_BODY_BYTES + 1)}
        reply = send(anonymous, PROJECTS, not_to_be_read(), headers)
        with_key = headers | {PROXY_KEY_HEADER: "test-proxy-key"}
        assert send(anonymous, PROJECTS, not_to_be_read(), with_key).status == 413
    finally:
        get_settings.cache_clear()
    assert reply.status == 403
