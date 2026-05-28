import type { PawsApi } from "./contracts";
import { API_MODE } from "./config";
import { mockPawsApi } from "./mock";
import { realPawsApi } from "./real";

export type { PawsApi } from "./contracts";

export const pawsApi: PawsApi = API_MODE === "real" ? realPawsApi : mockPawsApi;
