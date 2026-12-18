import httpx2
import pytest

from streams_explorer.core.services import kafkaconnect
from streams_explorer.core.services.kafkaconnect import KafkaConnect

connector_data = {
    "configs": [
        {
            "definition": {
                "name": "connection.password",
                "type": "PASSWORD",
                "display_name": "Connection Password",
            },
            "value": {
                "name": "connection.password",
                "value": "[hidden]",
            },
        },
    ]
}


class TestKafkaConnect:
    kafkaconnect.url = "http://localhost:8083"

    def test_extract_connector_class_basename(self):
        assert (
            KafkaConnect.extract_connector_class_basename(
                "io.confluent.connect.elasticsearch.ElasticsearchSinkConnector"
            )
            == "ElasticsearchSinkConnector"
        )
        assert (
            KafkaConnect.extract_connector_class_basename("ElasticsearchSinkConnector")
            == "ElasticsearchSinkConnector"
        )

    def test_sanitize_connector_config(self, monkeypatch: pytest.MonkeyPatch):
        requests: list[httpx2.Request] = []

        def handler(request: httpx2.Request) -> httpx2.Response:
            requests.append(request)
            assert request.method == "PUT"
            assert (
                str(request.url)
                == "http://localhost:8083/connector-plugins/ConnectorClass/config/validate"
            )
            return httpx2.Response(200, json=connector_data)

        monkeypatch.setattr(
            kafkaconnect,
            "client",
            httpx2.Client(transport=httpx2.MockTransport(handler)),
        )
        connector_config = {
            "connector.class": "ConnectorClass",
            "connection.password": "supersecret",
        }
        for _ in range(2):
            assert KafkaConnect.sanitize_connector_config(connector_config) == {
                "connector.class": "ConnectorClass",
                "connection.password": "[hidden]",
            }
        assert len(requests) == 1  # Verify caching works
