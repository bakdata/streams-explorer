import { ExternalLink } from "lucide-react";
import {
  useGetLinkingApiNodeLinkingNodeIdGet,
  useGetNodeInfoApiNodeNodeIdGet,
} from "../lib/api/fetchers";
import type { NodeInfoListItem } from "../lib/api/model";
import CopyButton from "./CopyButton";
import style from "./Details.module.css";
import Json from "./Json";
import Schema from "./Schema";
import button from "./ui/Button.module.css";
import Notice from "./ui/Notice";

const Skeleton = () => (
  <div className={style.skeleton} aria-label="Loading details">
    <div className={style.links}>
      <div className={`${style.bone} ${style.boneLink}`} />
    </div>
    {[88, 120, 64].map((width) => (
      <div key={width} className={style.row}>
        <div className={style.bone} style={{ width: 72 }} />
        <div className={style.bone} style={{ width }} />
      </div>
    ))}
    <div className={style.block}>
      <div className={`${style.bone} ${style.boneBlock}`} />
    </div>
  </div>
);

const Details = ({ nodeId }: { nodeId: string }) => {
  const { data, isLoading, error } = useGetNodeInfoApiNodeNodeIdGet(nodeId);
  if (isLoading) return <Skeleton />;
  if (!data || error) {
    return (
      <Notice type="warning" data-testid="no-node-info">
        No node details available
      </Notice>
    );
  }
  if (data.info.length === 0) return null;
  const links = data.info.filter(({ type }) => type === "link");
  const items = data.info.filter(({ type }) => type !== "link");
  return (
    <div className={style.content}>
      {links.length > 0 && (
        <div className={style.links}>
          {links.map((item) => (
            <Link key={item.name} nodeId={nodeId} item={item} />
          ))}
        </div>
      )}
      <dl data-testid="node-info">
        {items.map((item) => (
          <div
            key={item.name}
            className={item.type === "json" ? style.block : style.row}
          >
            <Item nodeId={nodeId} item={item} />
          </div>
        ))}
      </dl>
    </div>
  );
};

interface ItemProps {
  nodeId: string;
  item: NodeInfoListItem;
}

const Item = ({ nodeId, item: { name, type, value } }: ItemProps) => {
  if (type === "json" && name === "Schema") {
    return <Schema nodeId={nodeId} title={name} />;
  }
  return (
    <>
      <dt>{name}</dt>
      <dd>{type === "json" ? <Json value={value} /> : value as string}</dd>
    </>
  );
};

const Link = ({ nodeId, item }: ItemProps) => {
  const { data: url, isLoading } = useGetLinkingApiNodeLinkingNodeIdGet(
    nodeId,
    { link_type: item.value as string }
  );
  return (
    <div className={style.link}>
      <a
        className={button.button}
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-disabled={!url}
        title={isLoading || url ? undefined : `${item.name} is not available`}
      >
        <ExternalLink size={16} />
        {item.name}
      </a>
      <CopyButton label={`Copy link to ${item.name}`} text={url} size={16} />
    </div>
  );
};

export default Details;
