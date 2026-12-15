from fastapi import FastAPI
from starlette.requests import HTTPConnection

from streams_explorer.streams_explorer import StreamsExplorer


def get_streams_explorer(connection: HTTPConnection) -> StreamsExplorer:
    return get_streams_explorer_from_state(connection.app)


def get_streams_explorer_from_state(app: FastAPI) -> StreamsExplorer:
    return app.state.streams_explorer
