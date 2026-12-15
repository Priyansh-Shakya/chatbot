from functools import lru_cache
from pydantic import PostgresDsn, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Automatically reads from .env and environment variables (case-insensitive by default)
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",  # Ignores extra vars in .env that aren't defined here
    )

    # Validates that the string is a valid Postgres URL
    database_url: PostgresDsn

    # Optional pool settings with sensible defaults
    db_pool_min_size: int = 2
    db_pool_max_size: int = 10

    @computed_field
    @property
    def raw_postgres_dsn(self) -> str:
        """Clean string for raw drivers like asyncpg or psycopg."""
        return str(self.database_url)

    @computed_field
    @property
    def sqlalchemy_async_dsn(self) -> str:
        """Converts postgresql:// to postgresql+asyncpg:// for SQLAlchemy."""
        return str(self.database_url).replace("postgresql://", "postgresql+asyncpg://", 1)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()