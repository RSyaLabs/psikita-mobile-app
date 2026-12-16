import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import { RequestAssessmentView } from "../../src/components/practitioner/session/RequestAssessmentView";

it("only submits the selected server instrument once while pending", async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const send = jest.fn(() => pending);
  const props = { onCancel: jest.fn(), onSendAssessment: send };
  const view = render(<RequestAssessmentView {...props} />);
  fireEvent.press(view.getByText("Kirim ke Pasien"));
  expect(send).not.toHaveBeenCalled();
  view.rerender(<RequestAssessmentView {...props} instruments={[
    { id: "one", name: "Instrumen A", duration: "5 menit" },
    { id: "two", name: "Instrumen B", duration: "3 menit" },
  ]} />);
  fireEvent.press(view.getByText("Instrumen B"));
  fireEvent.press(view.getByText("Kirim ke Pasien"));
  fireEvent.press(view.getByText("Mengirim…"));
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith("two");
  await act(async () => { finish(); await pending; });
});
