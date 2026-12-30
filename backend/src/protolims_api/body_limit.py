"""Limits on the size of a request's body.

FastAPI reads and parses the whole body before any permission check runs, so without a limit
anyone could make the API hold as much as they cared to send. Over the limit, the answer is
413. The size the request declares (Content-Length) is only trusted to refuse it: what
arrives is counted too, as the declared size may be missing or wrong.
"""

from fastapi import HTTPException, status
from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from protolims_api.read_only import IMPORT_PATH

MB = 1_000_000
MAX_BODY_BYTES = 1 * MB
# Imports are much bigger than other requests: this leaves room well beyond real ones.
MAX_IMPORT_BODY_BYTES = 5 * MB


def declared_size(scope: Scope) -> int:
    """The body's size according to Content-Length, or 0 if that's missing or unreadable."""
    try:
        return int(Headers(scope=scope).get("content-length", "0"))
    except ValueError:
        return 0


class LimitRequestBody:
    """Middleware that stops reading a request's body once it's over the limit.

    It must be the innermost middleware: see where it's added, in main.py.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        is_import = IMPORT_PATH.fullmatch(scope["path"]) is not None
        limit = MAX_IMPORT_BODY_BYTES if is_import else MAX_BODY_BYTES
        detail = f"This request is too large: the most that can be sent here is {limit // MB} MB."
        declared_too_large = declared_size(scope) > limit
        # The import checks who is asking before it reads the body, so that someone who isn't
        # signed in is told that, not this. It's refused when it first asks for the body.
        if declared_too_large and not is_import:
            response = JSONResponse({"detail": detail}, status.HTTP_413_CONTENT_TOO_LARGE)
            await response(scope, receive, send)
            return

        received = 0

        async def receive_within_limit() -> Message:
            nonlocal received
            if declared_too_large:
                raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail)
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail)
            return message

        await self.app(scope, receive_within_limit, send)
