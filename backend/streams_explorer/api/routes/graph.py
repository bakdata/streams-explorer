from typing import Annotated

from fastapi import APIRouter, Depends, WebSocket
from fastapi.exceptions import HTTPException
from starlette.websockets import WebSocketDisconnect

from streams_explorer.api.dependencies.streams_explorer import get_streams_explorer
from streams_explorer.core.services.dataflow_graph import PipelineNotFound
from streams_explorer.models.graph import Graph
from streams_explorer.streams_explorer import StreamsExplorer

router = APIRouter()


@router.get("", response_model=Graph)
async def get_positioned_graph(
    streams_explorer: Annotated[StreamsExplorer, Depends(get_streams_explorer)],
    pipeline_name: str | None = None,
):
    if pipeline_name:
        try:
            return await streams_explorer.get_positioned_pipeline_json_graph(
                pipeline_name
            )
        except PipelineNotFound as e:
            raise HTTPException(
                status_code=404, detail=f"Pipeline '{pipeline_name}' not found"
            ) from e
    return streams_explorer.get_positioned_json_graph()


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    streams_explorer: Annotated[StreamsExplorer, Depends(get_streams_explorer)],
):
    """Send application state updates through WebSocket."""
    await streams_explorer.client_manager.connect(websocket)

    try:
        # bring client up to date
        await streams_explorer.update_client_full(websocket)

        # keep websocket open, allows continuous update
        while websocket:
            await websocket.receive_text()

    except WebSocketDisconnect:
        # client disconnected: browser window closed or manual page refresh
        # continue to finally clause and remove client from client manager
        return
    finally:
        await streams_explorer.client_manager.disconnect(websocket)
