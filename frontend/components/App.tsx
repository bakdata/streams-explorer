import { useQueryClient } from "@tanstack/react-query";
import { Alert, App as AntApp, Spin } from "antd";
import { useEffect, useRef, useState } from "react";
import { useResizeDetector } from "react-resize-detector";
import {
  useGetMetricsApiMetricsGet,
  useGetPipelinesApiPipelinesGet,
  useGetPositionedGraphApiGraphGet,
  useUpdateApiUpdatePost,
} from "../lib/api/fetchers";
import type { Node } from "../lib/api/model";
import { useRouter } from "../lib/router";
import { ThemeProvider } from "../lib/theme";
import style from "./App.module.css";
import DetailsPanel from "./DetailsPanel";
import { useAppStatuses } from "./graph/useAppStatuses";
import GraphVisualization from "./graph/Visualization";
import Header from "./Header";
import { useStoredState } from "./useStoredState";

const NARROW_WIDTH = 720;
const PANEL_WIDTH = 416;
const NO_NODES: Node[] = [];

const toUrl = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      value ? [[key, value]] : []
    )
  ).toString();
  return search ? `/?${search}` : "/";
};

const Explorer = () => {
  const { query, push } = useRouter();
  const { message } = AntApp.useApp();
  const queryClient = useQueryClient();
  const pipeline = query.pipeline;
  const focusId = query["focus-node"];
  const [selectedId, setSelectedId] = useState<string>();
  const [focus, setFocus] = useState<{ id: string }>();
  const [refreshInterval, setRefreshInterval] = useStoredState<number>(
    "metrics-interval",
    30
  );
  const [animate, setAnimate] = useStoredState<boolean>("animate", true);
  const statuses = useAppStatuses();
  const stage = useRef<HTMLDivElement>(null);
  const { width = 0, height = 0 } = useResizeDetector({ targetRef: stage });

  const { mutateAsync: update, isPending: isUpdating } =
    useUpdateApiUpdatePost();
  const {
    data: graph,
    isLoading: isLoadingGraph,
    error: graphError,
    refetch: refetchGraph,
  } = useGetPositionedGraphApiGraphGet(
    pipeline ? { pipeline_name: pipeline } : undefined
  );
  const { data: pipelines, error: pipelineError } =
    useGetPipelinesApiPipelinesGet();
  const {
    data: metrics,
    isFetching: isFetchingMetrics,
    error: metricsError,
  } = useGetMetricsApiMetricsGet({
    query: {
      enabled: refreshInterval > 0,
      refetchInterval: refreshInterval > 0 && refreshInterval * 1000,
    },
  });

  const nodes = graph?.nodes ?? NO_NODES;
  const selected = nodes.find(({ id }) => id === selectedId);
  const isNarrow = width < NARROW_WIDTH;

  useEffect(() => {
    if (!graph || !focusId) return;
    if (!graph.nodes.some(({ id }) => id === focusId)) {
      message.error(`Node "${focusId}" doesn't exist`, 5);
      return;
    }
    setSelectedId(focusId);
    setFocus((previous) =>
      previous?.id === focusId ? previous : { id: focusId }
    );
  }, [graph, focusId, message]);

  useEffect(() => {
    if (!graphError) return;
    const detail: unknown = graphError.info?.detail;
    message.error(
      typeof detail === "string" ? detail : "Failed loading graph",
      5
    );
    if (graphError.status !== 404 || !pipeline) return;

    const hideMessage = message.warning("Refreshing pipelines", 0);
    (async () => {
      try {
        await update();
        await refetchGraph({ throwOnError: true });
        message.success("Found pipeline!");
      } catch {
        message.info("Redirecting to all pipelines");
        push("/");
      } finally {
        hideMessage();
      }
    })();
    // the retry must only run once per failed pipeline
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipeline, graphError?.status]);

  useEffect(() => {
    if (metricsError) message.warning("Failed fetching metrics");
  }, [metricsError, message]);

  useEffect(() => {
    if (pipelineError) message.error("Failed loading pipeline names");
  }, [pipelineError, message]);

  const focusNode = (id: string) => {
    setSelectedId(id);
    setFocus({ id });
    push(toUrl({ pipeline, "focus-node": id }));
  };

  const updateGraph = async () => {
    try {
      await update();
      await queryClient.invalidateQueries();
    } catch {
      message.error("Failed to update!");
    }
  };

  return (
    <div className={style.app}>
      <Header
        pipelines={pipelines?.pipelines ?? []}
        pipeline={pipeline}
        onPipelineChange={(name) => {
          setSelectedId(undefined);
          setFocus(undefined);
          push(toUrl({ pipeline: name }));
        }}
        nodes={nodes}
        statuses={statuses}
        focusedId={focus?.id}
        onFocus={focusNode}
        onUpdate={updateGraph}
        isUpdating={isUpdating}
        isFetchingMetrics={isFetchingMetrics}
        settings={{
          animate,
          setAnimate,
          refreshInterval,
          setRefreshInterval,
        }}
      />
      <main ref={stage} className={style.stage}>
        {graph && width > 0 && (
          <GraphVisualization
            data={graph}
            metrics={metrics}
            statuses={statuses}
            selectedId={selected?.id}
            onSelect={setSelectedId}
            width={width}
            height={height}
            insets={selected
              ? isNarrow
                ? { right: 0, bottom: height / 2 }
                : { right: PANEL_WIDTH, bottom: 0 }
              : undefined}
            focus={focus}
            animate={animate}
          />
        )}
        {isLoadingGraph && (
          <div className={style.center} data-testid="loading">
            <Spin size="large" description="Loading graph" />
          </div>
        )}
        {graphError && !isUpdating && !isLoadingGraph && !graph && (
          <div className={style.center}>
            <Alert
              title="Could not load the graph"
              type="error"
              showIcon
            />
          </div>
        )}
        {selected && (
          <DetailsPanel
            node={selected}
            status={statuses.get(selected.id)}
            metric={metrics?.find(({ node_id }) => node_id === selected.id)}
            onClose={() => setSelectedId(undefined)}
          />
        )}
      </main>
    </div>
  );
};

const App = () => (
  <ThemeProvider>
    <Explorer />
  </ThemeProvider>
);

export default App;
