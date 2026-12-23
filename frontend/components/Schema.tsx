import { Alert, Select, Skeleton } from "antd";
import { useState } from "react";
import {
  useGetNodeSchemaApiNodeNodeIdSchemaVersionGet,
  useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet,
} from "../lib/api/fetchers";
import style from "./Details.module.css";
import Json from "./Json";

const Schema = ({ nodeId }: { nodeId: string }) => {
  const [selected, setSelected] = useState<number>();
  const { data: versions = [], isLoading } =
    useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet(nodeId);
  const version = selected ?? versions.at(-1);
  const { data: schema, isLoading: isLoadingSchema } =
    useGetNodeSchemaApiNodeNodeIdSchemaVersionGet(nodeId, version!);

  if (isLoading) return <Skeleton active title={false} />;
  if (version === undefined) {
    return (
      <Alert
        data-testid="no-schema-versions"
        title="No schema available"
        type="info"
      />
    );
  }
  return (
    <div className={style.schema}>
      {versions.length > 1 && (
        <Select
          size="small"
          data-testid="schema-version"
          aria-label="Schema version"
          value={version}
          onChange={setSelected}
          options={versions.toReversed().map((value) => ({
            value,
            label: `v${value}`,
          }))}
        />
      )}
      {isLoadingSchema && <Skeleton active title={false} />}
      {!isLoadingSchema && !schema && (
        <Alert
          data-testid="no-schema"
          title="Error loading schema"
          type="error"
        />
      )}
      {schema && (
        <div data-testid="schema" style={{ width: "100%" }}>
          <Json value={schema} />
        </div>
      )}
    </div>
  );
};

export default Schema;
