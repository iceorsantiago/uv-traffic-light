import os
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./semaforo_uv.db"
    # Yachay Tech campus / Urcuqui (approximate)
    latitude: float = 0.4167
    longitude: float = -78.2
    timezone: str = "America/Guayaquil"
    uv_cache_ttl_seconds: int = 600
    # Open-Meteo's UV looks low for this site (max 10.45 in 2023-2025 vs UVI > 11 on 40-76 % of days in Quito records, Parra et al. 2019).
    # "clear_sky": rescale the model with a physical clear-sky estimate, keeping its cloud ratio and never
    # going below the model value. "none": use the raw model. See docs/UV_VALIDATION_PROTOCOL.md.
    uv_correction: str = "clear_sky"
    uv_ozone_du: float = 260.0
    uv_altitude_gain_per_km: float = 0.06
    # Kichwa strings are an unreviewed draft: hidden until a native speaker signs off (docs/REVIEW_KICHWA.md)
    enable_kichwa: bool = False
    # Final multiplier fitted from handheld-meter measurements (1.0 = not calibrated yet)
    uv_calibration_factor: float = 1.0
    # Secret used to hash phone numbers (set a random value in production)
    phone_hash_secret: str = "dev-only-change-me"
    # Key that signs the JWS access/refresh tokens (HS256). Empty = random key per process (tokens die on restart).
    jwt_secret: str = ""
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    # Optional Twilio (WhatsApp sandbox). Empty = outbound alerts only logged.
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_from: str = "whatsapp:+14155238886"
    cors_origins: str = "http://localhost:5173"
    alert_check_seconds: int = 900
    # Directory with the built frontend (empty = API only; use the Vite dev server)
    frontend_dist: str = ""
    # Shared secret for the ESP32 gateway (empty = open, dev only)
    gateway_token: str = ""
    # Public URL of the Twilio webhook, used to verify X-Twilio-Signature. Empty on Render: it is read
    # from RENDER_EXTERNAL_URL, which Render sets automatically (R-05).
    public_base_url: str = ""
    # Demo data (R-08): the free Render disk is ephemeral, so seed one example profile at startup.
    seed_demo: bool = False
    demo_phone: str = "+593990000000"
    # Upper bound of distinct 0.1-degree cells kept in memory (S-04)
    uv_cells_max: int = 64
    # Startup warm-up (R-04): wait at most this long for the first UV reading before serving traffic
    warmup_seconds: float = 8.0

    @property
    def effective_public_base_url(self) -> str:
        return (self.public_base_url or os.environ.get("RENDER_EXTERNAL_URL", "")).rstrip("/")

    @property
    def cors_list(self) -> list[str]:
        """Allowed origins: the configured ones plus the service's own public URL; never implicit '*' (R-06)."""
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        public = self.effective_public_base_url
        if public and public not in origins:
            origins.append(public)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
