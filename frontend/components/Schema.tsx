import { DownOutlined } from "@ant-design/icons";
import ReactJson from "@microlink/react-json-view";
import { Alert, Button, Dropdown, MenuProps, Space, Spin } from "antd";
import React, { useEffect, useState } from "react";
import {
  useGetNodeSchemaApiNodeNodeIdSchemaVersionGet,
  useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet,
} from "../lib/api/fetchers";
import style from "./Details.module.css";

interface SchemaProps {
  nodeId: string;
}

const Schema = ({ nodeId }: SchemaProps) => {
  const [schemaVersion, setSchemaVersion] = useState<number | null>(null);
  const {
    data: versions,
    isLoading: versionsLoading,
    error: versionsError,
  } = useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet(nodeId);

  const menu: MenuProps = {
    items: versions?.map((version) => ({
      key: version,
      label: `v${version}`,
    })),
    onClick: ({ key }) => setSchemaVersion(Number(key)),
  };

  const {
    data: schema,
    refetch: fetchSchema,
    isFetching: schemaLoading,
    error: schemaError,
  } = useGetNodeSchemaApiNodeNodeIdSchemaVersionGet(
    nodeId,
    schemaVersion as number,
    { query: { enabled: false } }
  );

  useEffect(() => {
    if (versions) {
      setSchemaVersion(versions[versions.length - 1]);
    }
  }, [versions]);

  useEffect(() => {
    if (schemaVersion) {
      fetchSchema();
    }
  }, [schemaVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  if (schemaLoading || versionsLoading) {
    return (
      <div className={style.loadingSpinnerContainer}>
        <Spin description="Loading schema..." />
      </div>
    );
  }

  if (!versions || !versions.length || versionsError) {
    return (
      <Alert
        data-testid="no-schema-versions"
        title="No schema available"
        type="warning"
        style={{ width: "14em", textAlign: "center" }}
      />
    );
  }
  if (!schema || schemaError) {
    return (
      <Alert
        data-testid="no-schema"
        title="Error loading schema"
        type="error"
      />
    );
  }
  if (schemaVersion && schema) {
    return (
      <Space orientation="vertical">
        <Dropdown menu={menu} disabled={versions.length < 2}>
          <Button data-testid="schema-version">
            v{schemaVersion} <DownOutlined />
          </Button>
        </Dropdown>
        <div className={style.jsonDetail} data-testid="schema">
          <ReactJson
            name={false}
            src={schema}
            displayDataTypes={false}
            collapsed={false}
          />
        </div>
      </Space>
    );
  }
  return null;
};

export default Schema;
