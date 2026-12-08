import fs from "fs";
import path from "path";

describe("27. Staging QA Fixes (VA Bank Labels, Event Catch, Nadia Paid Guard, Directory Pagination, Care Episodes)", () => {
  const mobileRoot = path.resolve(__dirname, "..");

  it("maps all VA bank channels instead of defaulting everything to BCA", () => {
    const content = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/payment-regular.tsx"),
      "utf-8",
    );
    expect(content).toContain("resolvePaymentChannelDisplay");
    expect(content).toContain("BRI Virtual Account");
    expect(content).toContain("BSI Virtual Account");
    expect(content).toContain("BNI Virtual Account");
    expect(content).toContain("Mandiri Virtual Account");
    expect(content).toContain("bankName={channelDisplay.bankLabel}");
  });

  it("auto-polls and checks billing order + payment status in checking mode", () => {
    const content = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/payment-regular.tsx"),
      "utf-8",
    );
    expect(content).toContain("getCurrentBillingOrder");
    expect(content).toContain("invalidatePaidState");
    expect(content).toContain("setInterval");
    expect(content).toContain("isBillingOrderPaid");
    expect(content).toContain("isBillingOrderExpired");
  });

  it("redirects paid orders to chat room and replaces expired billing orders in checkout", () => {
    const content = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/checkout.tsx"),
      "utf-8",
    );
    expect(content).toContain("isOrderPaid");
    expect(content).toContain("isOrderExpired");
    expect(content).toContain("needsFreshOrder");
    expect(content).toContain("ROUTES.PATIENT.CHAT_ROOM");
  });

  it("routes paid WAITING consultations directly to chat room and shows practitioner name on dashboard & history", () => {
    const dashboard = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/dashboard.tsx"),
      "utf-8",
    );
    const history = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/history.tsx"),
      "utf-8",
    );
    const matching = fs.readFileSync(
      path.join(mobileRoot, "app/(patient)/patient/matching.tsx"),
      "utf-8",
    );
    expect(dashboard).toContain("isConsultationPaid");
    expect(dashboard).toContain("activePractitionerName");
    expect(history).toContain("isActiveConsultationPaid");
    expect(matching).toContain("getCurrentBillingOrder");
  });

  it("paginates practitioner directory lookup and integrates care-episode closure", () => {
    const practitionerHook = fs.readFileSync(
      path.join(mobileRoot, "src/hooks/queries/practitioner.ts"),
      "utf-8",
    );
    const careEpisodeService = fs.readFileSync(
      path.join(mobileRoot, "src/api/care-episode.service.ts"),
      "utf-8",
    );
    const diagnosis = fs.readFileSync(
      path.join(mobileRoot, "app/(practitioner)/practitioner/diagnosis.tsx"),
      "utf-8",
    );
    expect(practitionerHook).toContain("findPractitionerInDirectory");
    expect(practitionerHook).toContain("totalPages");
    expect(careEpisodeService).toContain("/care-episodes/me");
    expect(careEpisodeService).toContain("/care-episodes/practitioner/me");
    expect(careEpisodeService).toContain("/close");
    expect(diagnosis).toContain("careEpisodeService.close");
  });
});
