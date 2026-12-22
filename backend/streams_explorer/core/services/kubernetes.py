from __future__ import annotations

import asyncio
import re
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime
from functools import cached_property
from typing import TYPE_CHECKING, Any, NamedTuple, TypedDict

import httpx2
from lightkube import AsyncClient
from lightkube.core.exceptions import ConfigError
from lightkube.resources import events_v1
from lightkube.resources.apps_v1 import Deployment, StatefulSet
from lightkube.resources.batch_v1 import CronJob, Job
from loguru import logger

from streams_explorer.core.config import settings
from streams_explorer.core.k8s_app import K8sObject
from streams_explorer.core.k8s_config_parser import K8sConfigParser
from streams_explorer.models.k8s import K8sDeploymentUpdateType, K8sReason

if TYPE_CHECKING:
    from streams_explorer.streams_explorer import StreamsExplorer

RETRY_DELAY = 5


class Event(events_v1.Event):
    # the kubelet sends null, which the generated model rejects
    eventTime: datetime | None = None  # ty: ignore[incompatible-attribute-override]


class K8sResource(NamedTuple):
    type: type[Any]
    callback: Callable[[Any], Awaitable[None]]
    delay: int = 0


class K8sDeploymentUpdate(TypedDict):
    type: K8sDeploymentUpdateType
    object: K8sObject


class K8sEventUpdate(TypedDict):
    type: K8sDeploymentUpdateType
    object: Event


@dataclass
class K8sEvent:
    """Wrapper around Event with added convenience methods."""

    object: Event

    @property
    def is_valid(self) -> bool:
        return bool(self.object.regarding and self.object.regarding.fieldPath)

    @cached_property
    def name(self) -> str:
        """Extract deployment name from pod."""
        assert self.object.regarding
        assert self.object.regarding.fieldPath
        return re.findall(r"{(.+?)}", self.object.regarding.fieldPath)[0]

    @property
    def id(self) -> str:
        assert self.object.regarding
        return K8sConfigParser.namespace(self.name, self.object.regarding.namespace)

    @property
    def reason(self) -> K8sReason | None:
        return K8sReason.from_str(self.object.reason or "")


class Kubernetes:
    namespaces: list[str] = settings.k8s.deployment.namespaces

    def __init__(self, streams_explorer: StreamsExplorer) -> None:
        self.streams_explorer = streams_explorer
        self.tasks: set[asyncio.Task[None]] = set()

    async def setup(self) -> None:
        try:
            self.client = AsyncClient()
        except ConfigError as e:
            raise Exception("Could not load K8s environment configuration") from e
        logger.info("Connecting to K8s at {}", self.client.config.cluster.server)

    async def watch(self) -> None:
        async def handle_event(update: K8sEventUpdate) -> None:
            # events are deleted when they expire, long after they happened
            if update["type"] is not K8sDeploymentUpdateType.DELETED:
                await self.streams_explorer.handle_event(K8sEvent(update["object"]))

        handle_deployment = self.streams_explorer.handle_deployment_update
        resources = (
            K8sResource(Deployment, handle_deployment),
            K8sResource(StatefulSet, handle_deployment),
            K8sResource(Job, handle_deployment),
            K8sResource(CronJob, handle_deployment),
            K8sResource(Event, handle_event, delay=5),
        )

        for resource in resources:
            await asyncio.sleep(resource.delay)
            for namespace in self.namespaces:
                # create background task and store a strong reference to prevent
                # garbage collection while the task is scheduled on the event loop
                # https://docs.python.org/3/library/asyncio-task.html#asyncio.create_task
                task = asyncio.create_task(self.__watch_namespace(namespace, resource))
                self.tasks.add(task)
                # remove task from collection upon completion
                task.add_done_callback(self.tasks.discard)

    async def __watch_namespace(self, namespace: str, resource: K8sResource) -> None:
        known: dict[str, Any] = {}
        while True:
            try:
                await self.__list_and_watch(namespace, resource, known)
            except httpx2.HTTPError as e:
                logger.warning(
                    "Restarting {} watch in {}: {!r}",
                    resource.type.__name__,
                    namespace,
                    e,
                )
            except Exception:
                logger.exception(
                    "Restarting {} watch in {}", resource.type.__name__, namespace
                )
            await asyncio.sleep(RETRY_DELAY)

    async def __list_and_watch(
        self, namespace: str, resource: K8sResource, known: dict[str, Any]
    ) -> None:
        listing = self.client.list(resource.type, namespace=namespace)
        current = {item.metadata.name: item async for item in listing}

        for name in known.keys() - current.keys():
            await self.__notify(
                resource, K8sDeploymentUpdateType.DELETED, known.pop(name)
            )

        for name, item in current.items():
            previous = known.get(name)
            if (
                previous
                and previous.metadata.resourceVersion == item.metadata.resourceVersion
            ):
                continue
            known[name] = item
            await self.__notify(
                resource,
                K8sDeploymentUpdateType.MODIFIED
                if previous
                else K8sDeploymentUpdateType.ADDED,
                item,
            )

        async for event_type, item in self.client.watch(
            resource.type,
            namespace=namespace,
            resource_version=listing.resourceVersion,
        ):
            update_type = K8sDeploymentUpdateType(event_type)
            if update_type is K8sDeploymentUpdateType.DELETED:
                known.pop(item.metadata.name, None)
            else:
                known[item.metadata.name] = item
            await self.__notify(resource, update_type, item)

    @staticmethod
    async def __notify(
        resource: K8sResource, update_type: K8sDeploymentUpdateType, item: Any
    ) -> None:
        try:
            await resource.callback({"type": update_type, "object": item})
        except Exception:
            logger.exception(
                "Could not handle {} {}", resource.type.__name__, item.metadata.name
            )
