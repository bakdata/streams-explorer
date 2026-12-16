import asyncio
import sys
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from loguru import logger

from streams_explorer.api.dependencies.streams_explorer import (
    get_streams_explorer_from_state,
)
from streams_explorer.application import get_application
from streams_explorer.core.config import settings
from streams_explorer.default import setup_default

# tracebacks would otherwise print local variables, such as connector credentials
logger.configure(handlers=[{"sink": sys.stderr, "diagnose": False}])


async def repeat_every(seconds: float, func: Callable[[], Awaitable[None]]) -> None:
    while True:
        try:
            await func()
        except Exception:
            logger.exception("Periodic update failed")
        await asyncio.sleep(seconds)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    await setup_default(app)()
    streams_explorer = get_streams_explorer_from_state(app)
    await streams_explorer.watch()

    async def update_connectors() -> None:
        streams_explorer.update_connectors()

    tasks = [
        asyncio.create_task(
            repeat_every(settings.graph.update_interval, streams_explorer.update_graph)
        )
    ]
    if settings.kafkaconnect.url:
        tasks.append(
            asyncio.create_task(
                repeat_every(settings.kafkaconnect.update_interval, update_connectors)
            )
        )
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


app = get_application(lifespan=lifespan)


def start() -> None:
    # Run the main for debugging.
    # You can also use uvicorn to start the backend with auto reload on code changes:  uvicorn main:app --reload
    uvicorn.run("main:app", host="0.0.0.0", port=8000)


if __name__ == "__main__":
    start()
