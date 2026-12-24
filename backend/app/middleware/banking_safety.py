"""Fail-closed boundary: no banking adapter is implemented in this application."""
import re
import time
from collections import defaultdict, deque
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

MONEY_RESOURCE = re.compile(r"(?:^|/)(?:transfers?|deposits?|withdrawals?|payments?|disbursements?)(?:/|$)", re.IGNORECASE)
SENSITIVE_DEMO_WRITE_PATH = re.compile(r"^/api/v1/(?:loan|uploads)(?:/|$)", re.IGNORECASE)
SIMULATED_TRANSFER_PATH = re.compile(r"^/api/v1/demo/transfers/?$", re.IGNORECASE)
SIMULATED_DEPOSIT_REQUEST_PATH = re.compile(r"^/api/v1/demo/deposit-requests/?$", re.IGNORECASE)
# Auth-code endpoints are write operations on /demo/transfers/auth-code/* — allow them through.
TRANSFER_AUTH_CODE_PATH = re.compile(r"^/api/v1/demo/transfers/auth-code/(?:request|verify)/?$", re.IGNORECASE)
# Fee preview and fee configuration admin endpoints.
FEE_ENDPOINT_PATH = re.compile(r"^/api/v1/demo/(?:fee-preview|admin/(?:accounts/[^/]+/fees|fees/[^/]+))/?$", re.IGNORECASE)

def banking_mutation_blocked(method: str, path: str) -> bool:
    if method.upper() in {"GET", "HEAD", "OPTIONS"}:
        return False
    # Explicitly permitted simulation endpoints that only write local ledger rows.
    if (
        SIMULATED_TRANSFER_PATH.fullmatch(path)
        or SIMULATED_DEPOSIT_REQUEST_PATH.fullmatch(path)
        or TRANSFER_AUTH_CODE_PATH.fullmatch(path)
        or FEE_ENDPOINT_PATH.fullmatch(path)
    ):
        return False
    return bool(MONEY_RESOURCE.search(path))

class BankingSafetyMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        if banking_mutation_blocked(request.method, request.url.path):
            return JSONResponse(status_code=503, content={"detail": "Demonstration only. No authorized banking provider is connected; financial execution is disabled.", "code": "BANKING_DEMONSTRATION_ONLY"})
        if request.method.upper() not in {"GET", "HEAD", "OPTIONS"} and SENSITIVE_DEMO_WRITE_PATH.search(request.url.path):
            return JSONResponse(status_code=503, content={"detail": "Demonstration only. Loan intake and document collection are disabled.", "code": "DEMONSTRATION_DATA_COLLECTION_DISABLED"})
        response = await call_next(request)
        response.headers["X-Banking-Mode"] = "demonstration"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=()"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

class AuthRateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app):
        super().__init__(app)
        self.requests = defaultdict(deque)

    async def dispatch(self, request, call_next):
        protected_write = request.method in {"POST", "PATCH", "PUT", "DELETE"} and (
            request.url.path.startswith("/api/v1/auth/") or request.url.path.startswith("/api/v1/demo/") or request.url.path.startswith("/api/v1/onboarding/")
        )
        if protected_write:
            now = time.monotonic()
            # Only trust the connected peer. Proxy configuration must be reviewed before launch.
            key = (request.client.host if request.client else "unknown", request.url.path)
            hits = self.requests[key]
            while hits and hits[0] <= now - 60:
                hits.popleft()
            if len(hits) >= 20:
                return JSONResponse(status_code=429, content={"detail": "Too many requests. Try again shortly."}, headers={"Retry-After": "60"})
            hits.append(now)
            if len(self.requests) > 10000:
                self.requests = defaultdict(deque, {k: v for k, v in self.requests.items() if v and v[-1] > now - 60})
        return await call_next(request)
