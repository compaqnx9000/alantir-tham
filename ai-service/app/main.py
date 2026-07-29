from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import ask, analyze
import dotenv

dotenv.load_dotenv()

app = FastAPI(title="Situation Awareness AI Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ask.router, prefix="/ai")
app.include_router(analyze.router, prefix="/ai")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ai"}
