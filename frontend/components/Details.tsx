import { CopyOutlined, ExportOutlined } from "@ant-design/icons";
import { Alert, App as AntApp, Button, Skeleton, Space } from "antd";
import copy from "copy-to-clipboard";
import {
  useGetLinkingApiNodeLinkingNodeIdGet,
  useGetNodeInfoApiNodeNodeIdGet,
} from "../lib/api/fetchers";
import type { NodeInfoListItem } from "../lib/api/model";
import style from "./Details.module.css";
import Json from "./Json";
import Schema from "./Schema";

const Details = ({ nodeId }: { nodeId: string }) => {
  const { data, isLoading, error } = useGetNodeInfoApiNodeNodeIdGet(nodeId);
  if (isLoading) return <Skeleton active title={false} />;
  if (!data || error) {
    return (
      <Alert
        data-testid="no-node-info"
        title="No node details available"
        type="warning"
        showIcon
      />
    );
  }
  const links = data.info.filter(({ type }) => type === "link");
  const items = data.info.filter(({ type }) => type !== "link");
  return (
    <>
      {links.length > 0 && (
        <div className={style.links}>
          {links.map((item) => (
            <Link key={item.name} nodeId={nodeId} item={item} />
          ))}
        </div>
      )}
      <dl className={style.list} data-testid="node-info">
        {items.map((item) => (
          <div
            key={item.name}
            className={item.type === "json" ? style.block : style.row}
          >
            <dt>{item.name}</dt>
            <dd>
              <Value nodeId={nodeId} item={item} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
};

interface ItemProps {
  nodeId: string;
  item: NodeInfoListItem;
}

const Value = ({ nodeId, item }: ItemProps) => {
  if (item.type !== "json") return item.value as string;
  if (item.name === "Schema") return <Schema nodeId={nodeId} />;
  return <Json value={item.value as object} />;
};

const Link = ({ nodeId, item }: ItemProps) => {
  const { message } = AntApp.useApp();
  const { data: url, isLoading } = useGetLinkingApiNodeLinkingNodeIdGet(
    nodeId,
    { link_type: item.value as string }
  );
  if (!isLoading && !url) return <span>{item.name} is not available</span>;
  return (
    <Space.Compact>
      <Button
        href={url}
        target="_blank"
        rel="noreferrer"
        loading={isLoading}
        icon={<ExportOutlined />}
      >
        {item.name}
      </Button>
      <Button
        aria-label={`Copy link to ${item.name}`}
        icon={<CopyOutlined />}
        disabled={isLoading}
        onClick={() => {
          copy(url!);
          message.success("Copied link to clipboard");
        }}
      />
    </Space.Compact>
  );
};

export default Details;
