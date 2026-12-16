import { billingOrders } from "./payment/billing";
import { bpjs } from "./payment/bpjs";
import { paymentCatalog } from "./payment/catalog";
import { serverPaymentContextFromApiResponse } from "./payment/context";
import { feedback } from "./payment/feedback";
import { transactions } from "./payment/transactions";

export {
  clearBillingOrders,
  createBillingOrderIdempotencyKey,
  type BillingOrderIntent,
  type BrandedBillingOrderDto,
} from "./payment/billing";
export { paymentMethodsSchema } from "./payment/catalog";
export {
  extractBillingGatewayChannelCode,
  toBillingGatewayChannelKey,
} from "./payment/channels";
export { isServerPaymentContext, mintServerPaymentContext } from "./payment/context";
export { isPaymentSettled } from "./payment/response";

export const paymentService = {
  serverPaymentContextFromApiResponse,
  ...paymentCatalog,
  ...billingOrders,
  ...transactions,
  ...bpjs,
  ...feedback,
};
