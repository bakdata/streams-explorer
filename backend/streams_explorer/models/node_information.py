from enum import StrEnum

from pydantic import BaseModel

from streams_explorer.core.services.dataflow_graph import NodeTypesEnum


class NodeInfoType(StrEnum):
    JSON = "json"
    BASIC = "basic"
    LINK = "link"


class NodeInfoListItem(BaseModel):
    name: str
    value: str | dict
    type: NodeInfoType


class NodeInformation(BaseModel):
    node_id: str
    node_type: NodeTypesEnum
    info: list[NodeInfoListItem]
