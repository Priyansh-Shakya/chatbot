from typing import Annotated
import asyncpg
from fastapi import Depends
from app.core.db import get_db

DbConn = Annotated[asyncpg.Connection , Depends(get_db)]