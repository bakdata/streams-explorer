export interface GraphTheme {
  nodes: Record<string, string>;
  edge: string;
  activeEdge: string;
  arrow: string;
  dot: string;
  text: string;
  halo: string;
  outline: string;
  failed: string;
  failedText: string;
  failedGlow: string;
}

export const lightTheme: GraphTheme = {
  nodes: {
    unknown: "#c5cbd5",
    running: "#4caf6a",
    paused: "#a3aab5",
    failed: "#cf1322",
    topic: "#a9bfdf",
    "error-topic": "#d8dee7",
    connector: "#a994dd",
    other: "#8fa0b8",
  },
  edge: "#c3cad4",
  activeEdge: "#8fa9cc",
  arrow: "#8595aa",
  dot: "#2f6fc4",
  text: "#1f2937",
  halo: "#f5f7faee",
  outline: "#1f2937",
  failed: "#cf1322",
  failedText: "#cf1322",
  failedGlow: "#cf13222e",
};

export const darkTheme: GraphTheme = {
  nodes: {
    unknown: "#4b5565",
    running: "#3f9a5a",
    paused: "#6b7280",
    failed: "#ff4d4f",
    topic: "#41608f",
    "error-topic": "#343d4d",
    connector: "#6b55a8",
    other: "#5b6b82",
  },
  edge: "#3d4757",
  activeEdge: "#4d6c99",
  arrow: "#6f7f96",
  dot: "#6ea8fe",
  text: "#e5e9f0",
  halo: "#0f131aee",
  outline: "#ffffff",
  failed: "#cf1322",
  failedText: "#ff7875",
  failedGlow: "#ff4d4f40",
};
