import { z } from "zod";
import { apiRequest } from "./client";
import { withQueryParams } from "./response";

const text = z.string().trim().min(1);
const catalog = z.object({
  data: z.array(z.object({
    id: text, code: text, label: text, category: z.string(),
    system: z.enum(["ICD10", "DSM5"]), description: z.string().nullish(),
  })),
});
export type DiagnosisCodeItemDto = z.infer<typeof catalog>["data"][number];

export const diagnosisCodesService = {
  getDiagnosisCodes: async (
    params?: {
      search?: string;
      system?: "ICD10" | "DSM5";
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ): Promise<DiagnosisCodeItemDto[]> => {
    const query = params
      ? withQueryParams("/diagnosis-codes", params)
      : "/diagnosis-codes";
    return apiRequest<DiagnosisCodeItemDto[]>(query, {
      signal,
      adapter: value => {
        const { data } = catalog.parse(value);
        if (params?.system && data.some(item => item.system !== params.system)) {
          throw new Error("Daftar kode belum dapat dipastikan.");
        }
        return data;
      },
    });
  },
};
