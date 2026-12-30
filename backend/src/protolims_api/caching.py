"""Which of the API's answers may be kept, to be given to other people.

The website's Worker asks Cloudflare to keep answers, and Cloudflare does as Cache-Control says.
On a site that is public and read-only, everyone who isn't signed in gets the same answers, so
those may be kept for an hour. An answer made for someone signed in, or for a private site,
must never be: when in doubt, it isn't kept.
"""

from fastapi import Request

from protolims_api.config import get_settings
from protolims_api.permissions import SESSION_COOKIE

# For Cloudflare (s-maxage) an hour; a browser must ask again each time.
SHARED = "public, max-age=0, s-maxage=3600"
NOT_KEPT = "no-store"


def cache_control(request: Request, status_code: int) -> str:
    """The Cache-Control header for the answer to this request."""
    settings = get_settings()
    # Any sign of signing in counts, whether or not it's valid. The cookie's name is looked for
    # in the text of every Cookie header, so that no way of writing one slips past.
    signed_in = "authorization" in request.headers or any(
        SESSION_COOKIE in cookies for cookies in request.headers.getlist("cookie")
    )
    shared = (
        request.method == "GET"
        and status_code == 200
        # The path as routed, with anything percent-encoded decoded.
        and not request.scope["path"].startswith("/api/v1/auth/")
        and not signed_in
        and settings.public_read
        and settings.read_only
    )
    return SHARED if shared else NOT_KEPT
