import { notesService } from "../src/api/notes.service";
import { apiRequest } from "../src/api/client";

jest.mock("../src/api/client", () => ({ apiRequest: jest.fn() }));

it("restores a finalized SOAP note without linked messages after reloading a session", async () => {
  const record = {
    id: "note-qa", consultationId: "session-qa", messageIds: null,
    version: 2, status: "COMPLETED", contentType: "soap",
    soap: { subjective: "S", objective: "O", assessment: "A", plan: "P" },
  };
  (apiRequest as jest.Mock).mockImplementationOnce((_path, options) =>
    Promise.resolve(options.adapter([record])),
  );
  await expect(notesService.getNotesByConsultation("session-qa")).resolves.toMatchObject([
    { id: record.id, version: 2, status: "COMPLETED", soap: record.soap },
  ]);
});

it("patches a SOAP draft with its version and validates the consultation", async () => {
  const soap = { subjective: "S", objective: "O", assessment: "A", plan: "P" };
  const request = apiRequest as jest.Mock;
  request.mockImplementationOnce((_path, options) => Promise.resolve(options.adapter({
    id: "n", consultationId: "c", contentType: "soap", status: "DRAFT", version: 3, soap,
  })));
  await expect(notesService.updateSoapNote("c", "n", 2, soap)).resolves.toMatchObject({ id: "n", version: 3 });
  expect(request).toHaveBeenLastCalledWith("/consultation/note/n", expect.objectContaining({
    method: "PATCH", body: JSON.stringify({ type: "soap", version: 2, ...soap }),
  }));
});
