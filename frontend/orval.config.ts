import { defineConfig } from "orval";

export default defineConfig({
  streamsExplorer: {
    input: "../backend/openapi.json",
    output: {
      mode: "single",
      clean: true,
      target: "./lib/api/fetchers.ts",
      schemas: "./lib/api/model",
      client: "react-query",
      httpClient: "axios",
      override: {
        mutator: {
          path: "./lib/mutator.ts",
          name: "customInstance",
        },
      },
    },
  },
});
