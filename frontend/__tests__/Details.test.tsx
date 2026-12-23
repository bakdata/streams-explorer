import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import nock from "nock";
import React from "react";

import { render, waitFor } from "@testing-library/react";
import Details from "../components/Details";

const renderWithClient = (ui: React.ReactElement) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
};

describe("display node information", () => {
  it("should handle node not found error", async () => {
    nock("http://localhost").get("/api/node/1").reply(404, {
      detail: 'Could not find information for node with name "fake-node"',
    });

    const { findByTestId } = renderWithClient(
      <Details nodeId="1" />
    );

    expect(await findByTestId("no-node-info")).toHaveTextContent(
      "No node details available"
    );
  });

  it("should show basic values", async () => {
    nock("http://localhost").get("/api/node/2").reply(200, {
      node_id: "2",
      node_type: "topic",
      info: [{ name: "Partitions", value: "12", type: "basic" }],
    });

    const { findByText } = renderWithClient(<Details nodeId="2" />);

    expect(await findByText("Partitions")).toBeInTheDocument();
    expect(await findByText("12")).toBeInTheDocument();
  });

  it("should handle streams app info", async () => {
    nock("http://localhost")
      .get("/api/node/atm-fraud-transactionavroproducer")
      .reply(200, {
        node_id: "atm-fraud-transactionavroproducer",
        node_type: "streaming-app",
        info: [
          { name: "Kibana Logs", value: "kibana", type: "link" },
          {
            name: "Labels",
            value: {
              app: "atm-fraud-transactionavroproducer",
              "app.kubernetes.io/managed-by": "Helm",
              chart: "streams-app-0.1.0",
              pipeline: "streams-explorer",
              release: "demo-transactionavroproducer",
            },
            type: "json",
          },
        ],
      });

    const nockLinking = nock("http://localhost")
      .get("/api/node/linking/atm-fraud-transactionavroproducer")
      .query({ link_type: "kibana" })
      .reply(
        200,
        JSON.stringify(
          "http://localhost:5601/app/kibana#/discover?_a=(columns:!(_source),query:(language:lucene,query:'kubernetes.labels.app:%20%22atm-fraud-transactionavroproducer%22'))"
        )
      );
    const { findByText, getByRole, getByText } = renderWithClient(
      <Details nodeId="atm-fraud-transactionavroproducer" />
    );

    await findByText("Kibana Logs");
    await waitFor(() =>
      expect(getByRole("link", { name: /Kibana Logs/ })).toHaveAttribute(
        "href",
        expect.stringContaining("http://localhost:5601/app/kibana")
      )
    );
    expect(nockLinking.isDone()).toBeTruthy();
    expect(getByText("Labels")).toBeInTheDocument();
    expect(getByText("streams-app-0.1.0", { exact: false }))
      .toBeInTheDocument();
  });

  it("should handle topic info", async () => {
    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic")
      .reply(200, {
        node_id: "atm-fraud-incoming-transactions-topic",
        node_type: "topic",
        info: [
          { name: "Topic Monitoring", value: "grafana", type: "link" },
          {
            name: "Schema",
            value: {},
            type: "json",
          },
        ],
      });

    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema")
      .reply(200, [1, 2]);

    const nockSchema2 = nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema/2")
      .reply(200, {
        type: "record",
        name: "Transaction2",
        namespace: "com.bakdata.kafka",
        fields: [
          {
            name: "transaction_id",
            type: { type: "string", "avro.java.string": "String" },
          },
          {
            name: "account_id",
            type: { type: "string", "avro.java.string": "String" },
          },
          { name: "amount", type: "int" },
          {
            name: "atm",
            type: { type: "string", "avro.java.string": "String" },
            default: "",
          },
          {
            name: "timestamp",
            type: { type: "long", logicalType: "timestamp-millis" },
          },
          {
            name: "location",
            type: {
              type: "record",
              name: "Location",
              fields: [
                { name: "latitude", type: "double" },
                { name: "longitude", type: "double" },
              ],
            },
          },
        ],
      });

    const nockSchema1 = nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema/1")
      .reply(200, {
        type: "record",
        name: "Transaction1",
        namespace: "com.bakdata.kafka",
        fields: [
          {
            name: "transaction_id",
            type: { type: "string", "avro.java.string": "String" },
          },
        ],
      });

    nock("http://localhost")
      .get(
        "/api/node/linking/atm-fraud-incoming-transactions-topic?link_type=grafana"
      )
      .reply(
        200,
        JSON.stringify(
          "http://localhost:3000/d/path/to/dashboard?var-topics=atm-fraud-incoming-transactions-topic"
        )
      );

    const { findByText, findByRole, findByTestId, getByTestId } =
      renderWithClient(
        <Details nodeId="atm-fraud-incoming-transactions-topic" />
      );

    await findByText("v2"); // get dropdown menu for schema version
    const schema2 = await findByTestId("schema");
    expect(nockSchema2.isDone()).toBeTruthy();
    expect(nockSchema1.isDone()).toBeFalsy();
    expect(schema2).toHaveTextContent("Transaction2");
    expect(schema2).toHaveTextContent("longitude");

    await userEvent.click(getByTestId("schema-version"));
    await userEvent.click(await findByRole("option", { name: "v1" }));

    await waitFor(() => {
      expect(getByTestId("schema-version")).toHaveTextContent("v1");
      expect(nockSchema1.isDone()).toBeTruthy();
    });

    await waitFor(() => {
      expect(schema2).not.toBeInTheDocument();
      const schema1 = getByTestId("schema");
      expect(schema1).toHaveTextContent("Transaction1");
    });
  });

  it("should show error if schema versions are unavailable", async () => {
    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic")
      .reply(200, {
        node_id: "atm-fraud-incoming-transactions-topic",
        node_type: "topic",
        info: [
          {
            name: "Schema",
            value: {},
            type: "json",
          },
        ],
      });

    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema")
      .reply(404);

    const { findByTestId } = renderWithClient(
      <Details nodeId="atm-fraud-incoming-transactions-topic" />
    );

    await findByTestId("no-schema-versions");
  });

  it("should show error if schema versions is empty", async () => {
    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic")
      .reply(200, {
        node_id: "atm-fraud-incoming-transactions-topic",
        node_type: "topic",
        info: [
          {
            name: "Schema",
            value: {},
            type: "json",
          },
        ],
      });

    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema")
      .reply(200, []);

    const { findByTestId } = renderWithClient(
      <Details nodeId="atm-fraud-incoming-transactions-topic" />
    );

    await findByTestId("no-schema-versions");
  });

  it("should show error if schema is unavailable", async () => {
    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic")
      .reply(200, {
        node_id: "atm-fraud-incoming-transactions-topic",
        node_type: "topic",
        info: [
          {
            name: "Schema",
            value: {},
            type: "json",
          },
        ],
      });

    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema")
      .reply(200, [1]);

    nock("http://localhost")
      .get("/api/node/atm-fraud-incoming-transactions-topic/schema/1")
      .reply(404);

    const { findByTestId } = renderWithClient(
      <Details nodeId="atm-fraud-incoming-transactions-topic" />
    );

    await findByTestId("no-schema");
  });
});
