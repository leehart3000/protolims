"""FastAPI application entry point."""

import secrets

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.base import RequestResponseEndpoint

from protolims_api.body_limit import LimitRequestBody
from protolims_api.caching import NOT_KEPT, cache_control
from protolims_api.config import get_settings
from protolims_api.db import SessionDep
from protolims_api.permissions import require_sign_in_when_private
from protolims_api.read_only import READ_ONLY_MESSAGE, allowed_while_read_only
from protolims_api.routers import (
    assays,
    auth,
    data_files,
    importing,
    members,
    projects,
    samples,
    studies,
    subjects,
    tokens,
    users,
)

PROXY_KEY_HEADER = "X-ProtoLIMS-Proxy-Key"

# Stays open so deploys can check the new API is running: it doesn't use the database. They
# check the database through the website, which sends the key.
OPEN_PATHS = frozenset({"/health"})

app = FastAPI(
    title="ProtoLIMS API",
    version="0.1.0",
    description="Multi-omics LIMS: sample tracking, provenance, assay metadata and results.",
    # The documentation page is served below, with Swagger UI's files from the website itself.
    docs_url=None,
    redoc_url=None,
    openapi_url="/api/openapi.json",
)


# The API's documentation page (Swagger UI). Its script, styles and start-up script all come
# from the website itself (frontend/public: swagger-ui/, copied by
# frontend/scripts/copy-swagger-ui.mjs, and swagger-ui-start.js), not from a CDN or inline, so
# the security policy can allow only the site's own scripts (frontend/public/_headers).
API_DOCS_PAGE = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>ProtoLIMS API</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <link rel="stylesheet" href="/swagger-ui/swagger-ui.css">
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/swagger-ui/swagger-ui-bundle.js"></script>
    <script src="/swagger-ui-start.js"></script>
  </body>
</html>
"""


@app.get("/api/docs", include_in_schema=False)
async def api_docs() -> HTMLResponse:
    """The API's documentation page."""
    return HTMLResponse(API_DOCS_PAGE)


# Signing in is always open. Everything else needs someone signed in when public reading is off.
private = [Depends(require_sign_in_when_private)]
app.include_router(projects.router, prefix="/api/v1", dependencies=private)
app.include_router(studies.router, prefix="/api/v1", dependencies=private)
app.include_router(subjects.router, prefix="/api/v1", dependencies=private)
app.include_router(samples.router, prefix="/api/v1", dependencies=private)
app.include_router(assays.router, prefix="/api/v1", dependencies=private)
app.include_router(data_files.router, prefix="/api/v1", dependencies=private)
app.include_router(importing.router, prefix="/api/v1", dependencies=private)
app.include_router(auth.router, prefix="/api/v1")
app.include_router(tokens.router, prefix="/api/v1")
app.include_router(members.router, prefix="/api/v1", dependencies=private)
app.include_router(users.router, prefix="/api/v1", dependencies=private)


# Added first, so it runs last, after the two checks below. It has to be inside them: they
# read the body in a task group, which would wrap the refusal raised while reading it, and
# FastAPI would answer 400 rather than 413.
app.add_middleware(LimitRequestBody)


@app.middleware("http")
async def refuse_changes_when_read_only(
    request: Request, call_next: RequestResponseEndpoint
) -> Response:
    """When the site is read-only, refuse anything that would change something."""
    if get_settings().read_only and not allowed_while_read_only(request.method, request.url.path):
        return JSONResponse({"detail": READ_ONLY_MESSAGE}, status_code=423)
    return await call_next(request)


# Added after the check above, so it runs before it: requests without the proxy key never get
# further.
@app.middleware("http")
async def require_proxy_key(request: Request, call_next: RequestResponseEndpoint) -> Response:
    """When a proxy key is set, refuse requests that didn't come through the website."""
    key = get_settings().proxy_key
    if key is not None and request.url.path not in OPEN_PATHS:
        sent = request.headers.get(PROXY_KEY_HEADER, "")
        if not secrets.compare_digest(sent.encode(), key.get_secret_value().encode()):
            return JSONResponse({"detail": "Forbidden"}, status_code=403)
    return await call_next(request)


# Added last, so it is outermost: it marks every answer, refusals by the checks above included.
@app.middleware("http")
async def say_what_may_be_kept(request: Request, call_next: RequestResponseEndpoint) -> Response:
    """Say on every answer from the API whether it may be kept (see caching.py)."""
    response = await call_next(request)
    if request.scope["path"].startswith("/api/v1/"):
        response.headers["Cache-Control"] = cache_control(request, response.status_code)
    return response


@app.exception_handler(Exception)
async def unexpected_error(request: Request, exc: Exception) -> Response:
    """The plain 500 for an unexpected error, marked as not to be kept. It's made outside every
    middleware, so the one above can't mark it. The error is still raised, and so logged."""
    return PlainTextResponse(
        "Internal Server Error", status_code=500, headers={"Cache-Control": NOT_KEPT}
    )


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    """Report that the API is running."""
    return {"status": "ok"}


@app.get("/health/db", tags=["system"])
async def health_db(session: SessionDep) -> dict[str, str]:
    """Report whether the API can reach the database."""
    try:
        await session.execute(text("select 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok", "database": "ok"}
