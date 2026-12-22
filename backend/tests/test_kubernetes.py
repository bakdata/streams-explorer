import asyncio
import json
from collections.abc import AsyncIterator, Callable

import httpx2
import pytest
import pytest_asyncio
from lightkube import AsyncClient, KubeConfig
from lightkube.config.models import Cluster, User
from pytest_mock import MockerFixture

from streams_explorer.core.services import kubernetes as kubernetes_module
from streams_explorer.core.services.kubernetes import Event, K8sEvent, Kubernetes
from streams_explorer.core.services.metric_providers import MetricProvider
from streams_explorer.defaultlinker import DefaultLinker
from streams_explorer.models.k8s import K8sDeploymentUpdateType, K8sReason
from streams_explorer.streams_explorer import StreamsExplorer
from tests.utils import get_streaming_app_deployment

NAMESPACE = "test-namespace"
EXPIRED = {
    "type": "ERROR",
    "object": {"kind": "Status", "code": 410, "message": "too old resource version"},
}


def deployment(name: str, version: str = "1") -> dict:
    item = get_streaming_app_deployment(name, namespace=NAMESPACE).to_dict()
    item["metadata"]["resourceVersion"] = version
    return item


def pod_event(reason: str, version: str = "1") -> dict:
    return {
        "metadata": {"name": f"app1.{version}", "resourceVersion": version},
        "eventTime": None,
        "reason": reason,
        "type": "Normal",
        "regarding": {
            "namespace": NAMESPACE,
            "fieldPath": "spec.containers{app1}",
        },
    }


class FakeApi:
    """Answers with the scripted lists and watches, then keeps the watch open."""

    def __init__(self) -> None:
        self.lists: dict[str, list[list[dict]]] = {}
        self.watches: dict[str, list[list[dict] | Exception | int]] = {}
        self.watched_versions: list[str] = []
        self.idle = asyncio.Event()

    async def __call__(self, request: httpx2.Request) -> httpx2.Response:
        plural = request.url.path.rsplit("/", 1)[-1]
        if "watch" not in request.url.params:
            lists = self.lists.get(plural, [[]])
            items = lists.pop(0) if len(lists) > 1 else lists[0]
            return httpx2.Response(
                200, json={"metadata": {"resourceVersion": "100"}, "items": items}
            )

        if watches := self.watches.get(plural):
            self.watched_versions.append(request.url.params["resourceVersion"])
            match watches.pop(0):
                case Exception() as e:
                    raise e
                case int() as status_code:
                    return httpx2.Response(status_code)
                case events:
                    return httpx2.Response(
                        200, text="".join(json.dumps(e) + "\n" for e in events)
                    )
        if plural in self.watches:
            self.idle.set()
        await asyncio.Event().wait()
        raise AssertionError


@pytest_asyncio.fixture
async def api() -> FakeApi:
    return FakeApi()


@pytest_asyncio.fixture
async def explorer(
    api: FakeApi, mocker: MockerFixture
) -> AsyncIterator[StreamsExplorer]:
    mocker.patch.object(Kubernetes, "namespaces", [NAMESPACE])
    explorer = StreamsExplorer(DefaultLinker(), MetricProvider)
    explorer.kubernetes.client = AsyncClient(
        KubeConfig.from_one(cluster=Cluster(server="http://kubernetes"), user=User()),
        transport=httpx2.MockTransport(api),
    )
    yield explorer
    for task in explorer.kubernetes.tasks:
        task.cancel()


@pytest.fixture
def watch(api: FakeApi, explorer: StreamsExplorer, mocker: MockerFixture) -> Callable:
    async def run() -> None:
        sleep = asyncio.sleep
        mocker.patch.object(kubernetes_module.asyncio, "sleep", lambda _: sleep(0))
        await explorer.kubernetes.watch()
        await asyncio.wait_for(api.idle.wait(), timeout=5)

    return run


@pytest.mark.asyncio
async def test_watch_updates(api: FakeApi, explorer: StreamsExplorer, watch: Callable):
    api.lists["deployments"] = [[deployment("app1"), deployment("app2")]]
    api.watches["deployments"] = [
        [
            {"type": "ADDED", "object": deployment("app3", "101")},
            {"type": "DELETED", "object": deployment("app1", "102")},
        ]
    ]

    await watch()

    assert explorer.applications.keys() == {
        f"{NAMESPACE}/app2",
        f"{NAMESPACE}/app3",
    }
    assert api.watched_versions == ["100"]


@pytest.mark.parametrize(
    "failure",
    [
        pytest.param([EXPIRED], id="expired"),
        pytest.param(410, id="expired-http-status"),
        pytest.param(401, id="unauthorized"),
        pytest.param(500, id="server-error"),
        pytest.param(httpx2.ConnectError("refused"), id="connection-refused"),
    ],
)
@pytest.mark.asyncio
async def test_watch_restart_removes_missed_deletion(
    api: FakeApi,
    explorer: StreamsExplorer,
    watch: Callable,
    failure: list[dict] | Exception | int,
):
    api.lists["deployments"] = [
        [deployment("app1"), deployment("app2")],
        [deployment("app2"), deployment("app3")],
    ]
    api.watches["deployments"] = [failure]

    await watch()

    assert explorer.applications.keys() == {
        f"{NAMESPACE}/app2",
        f"{NAMESPACE}/app3",
    }


@pytest.mark.asyncio
async def test_watch_restart_keeps_state_of_unchanged_app(
    api: FakeApi, explorer: StreamsExplorer, watch: Callable, mocker: MockerFixture
):
    update = mocker.spy(explorer, "_handle_app_update")
    api.lists["deployments"] = [[deployment("app1")]]
    api.watches["deployments"] = [[EXPIRED]]

    await watch()

    assert update.call_count == 1


@pytest.mark.asyncio
async def test_failing_update_does_not_stop_watch(
    api: FakeApi, explorer: StreamsExplorer, watch: Callable
):
    broken = deployment("broken")
    broken["spec"]["template"]["spec"]["containers"][0]["env"] = [
        {"name": "LABELED_INPUT_TOPICS", "value": "not-a-label"}
    ]
    api.watches["deployments"] = [
        [
            {"type": "ADDED", "object": broken},
            {"type": "ADDED", "object": deployment("app1")},
        ]
    ]

    await watch()

    assert explorer.applications.keys() == {f"{NAMESPACE}/app1"}


@pytest.mark.asyncio
async def test_events_update_state(
    api: FakeApi, explorer: StreamsExplorer, watch: Callable
):
    api.lists["deployments"] = [[deployment("app1")]]
    api.watches["events"] = [
        [
            {"type": "ADDED", "object": pod_event("Pulled", "101")},
            {"type": "ADDED", "object": pod_event("Unhealthy", "102")},
            {"type": "ADDED", "object": pod_event("Started", "103")},
            {"type": "DELETED", "object": pod_event("Pulled", "101")},
        ]
    ]

    await watch()

    assert explorer.applications[f"{NAMESPACE}/app1"].state is K8sReason.STARTED


@pytest.mark.asyncio
async def test_deployment_update_keeps_state(explorer: StreamsExplorer):
    app = get_streaming_app_deployment("app1", namespace=NAMESPACE)
    await explorer.handle_deployment_update(
        {"type": K8sDeploymentUpdateType.ADDED, "object": app}
    )
    await explorer.handle_event(K8sEvent(Event.from_dict(pod_event("Started"))))
    await explorer.handle_deployment_update(
        {"type": K8sDeploymentUpdateType.MODIFIED, "object": app}
    )

    assert explorer.applications[f"{NAMESPACE}/app1"].state is K8sReason.STARTED
