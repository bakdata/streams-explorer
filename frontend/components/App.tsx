import { DownOutlined, LoadingOutlined } from "@ant-design/icons";
import {
  Alert,
  Button,
  Dropdown,
  Layout,
  MenuProps,
  message,
  Row,
  Spin,
} from "antd";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useResizeDetector } from "react-resize-detector";
import {
  useGetMetricsApiMetricsGet,
  useGetPipelinesApiPipelinesGet,
  useGetPositionedGraphApiGraphGet,
  useUpdateApiUpdatePost,
} from "../lib/api/fetchers";
import { useRouter } from "../lib/router";
import DetailsCard from "./DetailsCard";
import Node from "./graph/Node";
import GraphVisualization from "./graph/Visualization";
import Search from "./Search";
import Settings from "./Settings";

const { Header, Content } = Layout;

const App: React.FC = () => {
  const ALL_PIPELINES = "all pipelines";
  const [currentPipeline, setCurrentPipeline] = useState(ALL_PIPELINES);
  const [detailNode, setDetailNode] = useState<Node>();
  const [focusedNode, setFocusedNode] = useState<Node>();
  const router = useRouter();
  const { query } = router;
  const ref = useRef<HTMLDivElement>(null);
  const onResize = useCallback(() => {}, []);
  const { width, height } = useResizeDetector({
    targetRef: ref,
    refreshMode: "debounce",
    refreshRate: 100,
    onResize,
  });
  const DEFAULT_REFRESH_INTERVAL = 30;
  const refreshIntervals: Record<number, string> = {
    0: "off",
    60: "60s",
    30: "30s",
    10: "10s",
  };
  const REFRESH_INTERVAL = "metrics-interval";
  const [refreshInterval, setRefreshInterval] = useState(0);
  const [animate, setAnimate] = useState(true);

  // on initial page load
  useEffect(() => {
    const storedRefreshInterval = Number(
      localStorage.getItem(REFRESH_INTERVAL) || DEFAULT_REFRESH_INTERVAL
    );
    setRefreshInterval(storedRefreshInterval);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    localStorage.setItem(REFRESH_INTERVAL, refreshInterval.toString());
  }, [refreshInterval]);

  const {
    mutate: updateMutate,
    mutateAsync: updateMutateAsync,
    isPending: isUpdating,
  } = useUpdateApiUpdatePost();

  const {
    data: graph,
    isLoading: isLoadingGraph,
    error: graphError,
  } = useGetPositionedGraphApiGraphGet(
    currentPipeline !== ALL_PIPELINES
      ? { pipeline_name: currentPipeline }
      : undefined
  );

  const {
    refetch: retryPipelineGraph,
  } = useGetPositionedGraphApiGraphGet(
    { pipeline_name: currentPipeline },
    { query: { enabled: false } }
  );

  const {
    data: pipelines,
    isLoading: isLoadingPipelines,
    error: pipelineError,
  } = useGetPipelinesApiPipelinesGet();

  const {
    data: metrics,
    isFetching: isFetchingMetrics,
    refetch: refetchMetrics,
    error: metricsError,
  } = useGetMetricsApiMetricsGet({
    query: {
      enabled: refreshInterval > 0,
      refetchInterval: refreshInterval > 0 ? refreshInterval * 1000 : false,
    },
  });

  useEffect(() => {
    if (!graph) return;

    const pipeline = query.pipeline;
    if (pipeline) {
      setCurrentPipeline(pipeline);
    }

    const focusNode = query["focus-node"];
    if (focusNode) {
      const node = graph?.nodes.find((node) => node.id === focusNode);
      if (node) {
        setDetailNode(node);
        setFocusedNode(node);
      }
    }
  }, [graph, query]);

  useEffect(() => {
    if (!graphError) return;

    const detail: unknown = graphError.info?.detail;
    message.error(
      typeof detail === "string" ? detail : "Failed loading graph",
      5
    );

    if (graphError.status !== 404 || currentPipeline === ALL_PIPELINES) return;

    // Pipeline not found — scrape then retry, sequentially.
    const hideMessage = message.warning("Refreshing pipelines", 0);
    (async () => {
      try {
        await updateMutateAsync();
        await retryPipelineGraph();
        message.success("Found pipeline!");
      } catch {
        redirectAllPipelines();
      } finally {
        hideMessage();
      }
    })();
  }, [graphError]); // eslint-disable-line react-hooks/exhaustive-deps

  const redirectAllPipelines = () => {
    message.info("Redirecting to all pipelines");
    setCurrentPipeline(ALL_PIPELINES);
    router.push("/");
  };

  useEffect(() => {
    if (metricsError) {
      message.warning("Failed fetching metrics");
    }
  }, [metricsError]);

  useEffect(() => {
    if (pipelineError) {
      message.error("Failed loading pipeline names");
    }
  }, [pipelineError]);

  const pipelineMenu: MenuProps = {
    items: [
      { key: ALL_PIPELINES, label: <i>{ALL_PIPELINES}</i> },
      ...(pipelines?.pipelines ?? []).map((name) => ({
        key: name,
        label: name,
      })),
    ],
    onClick: ({ key }) => {
      router.push(key === ALL_PIPELINES ? "/" : `/?pipeline=${key}`);
      setCurrentPipeline(key);
      setFocusedNode(undefined);
    },
  };

  const refreshMenu: MenuProps = {
    items: Object.entries(refreshIntervals).map(([key, label]) => ({
      key,
      label,
    })),
    onClick: ({ key }) => setRefreshInterval(Number(key)),
  };

  if (
    !isLoadingGraph
    && !isLoadingPipelines
    && !isUpdating
  ) {
    return (
      <div ref={ref} className="application">
        <Layout className="layout">
          <Header className="header">
            <div>
              Pipeline:&nbsp;
              <Dropdown menu={pipelineMenu} placement="bottomLeft" arrow>
                <Button data-testid="pipeline-current">
                  {currentPipeline}
                </Button>
              </Dropdown>
            </div>
            <Search
              nodes={graph?.nodes}
              focusedNode={focusedNode}
              setFocusedNode={setFocusedNode}
              setDetailNode={setDetailNode}
            />
            <div className="headerActions">
              <Button
                type="dashed"
                ghost
                onClick={() => {
                  updateMutate(undefined, {
                    onSuccess: () => router.reload(),
                    onError: () => message.error("Failed to update!"),
                  });
                }}
              >
                Update Graphs
              </Button>
              <Settings animate={animate} setAnimate={setAnimate} />
              <div>
                Metrics refresh:&nbsp;
                <Dropdown menu={refreshMenu}>
                  <a
                    className="metricsRefresh"
                    href="/#"
                    onClick={(e) => e.preventDefault()}
                  >
                    {refreshIntervals[refreshInterval]} <DownOutlined />
                  </a>
                </Dropdown>
              </div>
            </div>
            {isFetchingMetrics && (
              <Spin
                data-testid="metrics-spinner"
                style={{
                  position: "fixed",
                  top: "1.5em",
                  right: "1em",
                }}
                indicator={<LoadingOutlined spin />}
              />
            )}
          </Header>
          <Content
            style={{
              minHeight: "100vh",
              paddingTop: "64px",
              position: "relative",
            }}
          >
            <Row style={{ position: "fixed" }}>
              {graph
                ? (
                  <GraphVisualization
                    data-testid="graph"
                    data={graph}
                    metrics={metrics ?? null}
                    refetchMetrics={() => refetchMetrics()}
                    onClickNode={(node: Node) => setDetailNode(node)}
                    width={width ? width : window.innerWidth}
                    height={height ? height - 64 : window.innerHeight - 64}
                    focusedNode={focusedNode}
                    animate={animate}
                  />
                )
                : (
                  <Alert
                    title="Error"
                    description="Could not load graph"
                    type="error"
                    showIcon
                  />
                )}
            </Row>
            <Row
              style={{
                padding: "0 50px",
                width: width,
                zIndex: 1,
                top: height ? height - 147 : 400,
                position: "absolute",
              }}
            >
              <DetailsCard node={detailNode} />
            </Row>
          </Content>
        </Layout>
      </div>
    );
  }

  return (
    <div ref={ref} className="application">
      <div className="spinningContainer">
        <Spin
          data-testid="loading"
          description={isUpdating ? "Updating Pipelines..." : "Loading..."}
        />
      </div>
    </div>
  );
};

export default App;
