from collections.abc import Callable

import httpx2
import pytest

from streams_explorer.core.services import schemaregistry
from streams_explorer.core.services.dataflow_graph import NodeNotFound
from streams_explorer.core.services.schemaregistry import SchemaRegistry

schemaregistry.url = "http://localhost:8081"
topic = "test-topic"

type Handler = Callable[[httpx2.Request], httpx2.Response]


@pytest.fixture
def mock_handler(monkeypatch: pytest.MonkeyPatch) -> Callable[[Handler], None]:
    def mock(handler: Handler) -> None:
        monkeypatch.setattr(
            schemaregistry,
            "client",
            httpx2.Client(transport=httpx2.MockTransport(handler)),
        )

    return mock


def test_schemaregistry_versions(mock_handler: Callable[[Handler], None]):
    responses = [httpx2.Response(404), httpx2.Response(200, json=[1, 2, 3])]

    def handler(request: httpx2.Request) -> httpx2.Response:
        assert request.url.path == f"/subjects/{topic}-value/versions/"
        return responses.pop(0)

    mock_handler(handler)
    assert SchemaRegistry.get_versions(topic) == []
    assert SchemaRegistry.get_versions(topic) == [1, 2, 3]


def test_schemaregistry_schema(mock_handler: Callable[[Handler], None]):
    version = 1

    def handler(request: httpx2.Request) -> httpx2.Response:
        assert request.url.path == f"/subjects/{topic}-value/versions/{version}"
        return httpx2.Response(
            200,
            json={
                "subject": f"{topic}-value",
                "version": version,
                "id": version,
                "schema": '{"type":"record","name":"Test","namespace":"com.test","fields":[{"name":"first","type":"string"}]}',
            },
        )

    mock_handler(handler)
    assert SchemaRegistry.get_schema(topic, version=version) == {
        "type": "record",
        "name": "Test",
        "namespace": "com.test",
        "fields": [
            {"name": "first", "type": "string"},
        ],
    }


def test_schemaregistry_exception(mock_handler: Callable[[Handler], None]):
    mock_handler(lambda _: httpx2.Response(404, json={"error_code": 40401}))
    with pytest.raises(NodeNotFound):
        SchemaRegistry.get_schema(topic)


def test_support_without_schemaregistry():
    schemaregistry.url = None
    assert SchemaRegistry.get_versions(topic) == []
    assert SchemaRegistry.get_schema(topic) == {}
