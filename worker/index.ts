import type { Env } from "./env";
import { handleApi } from "./http/router";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleApi(request, env);
  },
} satisfies ExportedHandler<Env>;
