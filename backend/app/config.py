from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")
    gemini_api_key: str = ""
    gemini_model: str = Field(default="gemini-3.5-flash", pattern=r"^[a-zA-Z0-9._-]+$")
    chamber_fallback_model: str = Field(default="gemini-3.5-flash-lite", pattern=r"^[a-zA-Z0-9._-]+$")
    database_url: str = "sqlite:///" + (ROOT / "data" / "trustline.db").as_posix()
    ai_timeout: float = Field(default=90, ge=15, le=180)
    chamber_timeout: float = Field(default=150, ge=15, le=180)
    chat_per_minute: int = 10


