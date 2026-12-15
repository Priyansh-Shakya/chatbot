import asyncpg
from app.core.env_config import settings


pool: asyncpg.Pool | None

async def init_db() -> None:
    global pool


    pool = await asyncpg.create_pool(
        dsn=settings.raw_postgres_dsn,
        min_size=settings.db_pool_min_size,
        max_size=settings.db_pool_max_size
    )


async def close_db():
    if pool:
        await pool.close()


async def get_db():
    async with pool.acquire() as conn:
        yield conn