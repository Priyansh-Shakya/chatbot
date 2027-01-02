from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.db import init_db, close_db
from app.features.auth.router import router as auth_router
from app.features.profiles.router import router as profiles_router
from app.features.personas.router import router as personas_router
from app.features.characters.router import router as characters_router
from app.features.assets.router import router as assets_router
from app.features.chats.router import router as chats_router
from app.features.messages.router import router as messages_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    #* load dotenv variables
    load_dotenv()
    
    #* START DB
    await init_db()

    yield

    #* CLOSE DB
    await close_db()


app = FastAPI(lifespan=lifespan, title="Chat App API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(profiles_router, prefix="/api/v1", tags=["profiles"])
app.include_router(personas_router, prefix="/api/v1/personas", tags=["personas"])
app.include_router(characters_router, prefix="/api/v1", tags=["chats"]) # wait, tag is chats
app.include_router(assets_router, prefix="/api/v1/assets", tags=["assets"])
app.include_router(chats_router, prefix="/api/v1", tags=["chats"])
app.include_router(messages_router, prefix="/api/v1", tags=["chats"])
