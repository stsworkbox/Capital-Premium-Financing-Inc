from pydantic import model_validator
from urllib.parse import urlparse
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # App
    APP_NAME: str = "DBDA Enterprises LLC"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Security
    SECRET_KEY: str = "dev-secret-key-change-in-production-xxxxxxxxxxxxxxxxxx"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database — defaults to SQLite for development
    DATABASE_URL: str = "sqlite:///./capital_premium.db"

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:5174"

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",")]

    # Email
    MAIL_FROM: str = ""
    MAIL_SERVER: str = ""
    MAIL_PORT: int = 587
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_TLS: bool = True
    MAIL_SSL: bool = False

    # Frontend
    FRONTEND_URL: str = "http://localhost:5174"

    # File uploads
    UPLOAD_DIR: str = "app/uploads/files"
    MAX_UPLOAD_SIZE_MB: int = 10
    ALLOWED_EXTENSIONS: str = "pdf,jpg,jpeg,png,doc,docx"

    # Administrator bootstrap is supplied only by deployment configuration.
    ADMIN_EMAIL: str | None = None
    ADMIN_PASSWORD: str | None = None
    ENABLE_ADMIN_BOOTSTRAP: bool = False

    @model_validator(mode="after")
    def require_production_admin_credentials(self) -> "Settings":
        if self.ENVIRONMENT.lower() in {"production", "prod"}:
            if self.ENABLE_ADMIN_BOOTSTRAP:
                raise ValueError("Production admin creation must be a separate reviewed operator task.")
            if self.DEBUG:
                raise ValueError("DEBUG must be false in production.")
            if len(self.SECRET_KEY) < 32 or self.SECRET_KEY.startswith("dev-secret-key"):
                raise ValueError("Configure a strong production SECRET_KEY.")
            if self.DATABASE_URL.startswith("sqlite:"):
                raise ValueError("A managed PostgreSQL database is required in production.")
            for value in [self.FRONTEND_URL, *self.cors_origins]:
                parsed = urlparse(value)
                if parsed.scheme != "https" or not parsed.hostname or parsed.hostname in {"localhost", "127.0.0.1", "::1"} or parsed.username or parsed.password:
                    raise ValueError("Production frontend and CORS URLs must use public HTTPS origins.")
            if not self.MAIL_SERVER or not self.MAIL_USERNAME:
                raise ValueError("Production email delivery must be configured.")
            if not (self.MAIL_TLS or self.MAIL_SSL):
                raise ValueError("Production email delivery requires TLS or SSL.")
        return self

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
