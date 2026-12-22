import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CommunityFeedView } from "@/components/patient/community/CommunityFeedView";
import { CommunityDetailView } from "@/components/patient/community/CommunityDetailView";
import { CommunityEmptyView } from "@/components/patient/community/CommunityEmptyView";

const post = {
  id: "post-3", authorId: "user", isAnonymous: true,
  authorName: "Penulis Sintetis", title: "Contoh", content: "Cerita",
  createdAt: "2026-12-21T12:00:00Z",
};
const detail = {
  post, replies: [], onConsultDoctor: jest.fn(), onBack: jest.fn(), onSendReply: jest.fn(),
};

it("hides the author in both views, including initials and accessibility labels", () => {
  const onSelectPost = jest.fn();
  const onOpenCrisis = jest.fn();
  render(<CommunityFeedView posts={[post]} onOpenCrisis={onOpenCrisis}
    onCreatePost={jest.fn()} onSelectPost={onSelectPost} />);
  expect(screen.queryByText(post.authorName)).toBeNull();
  expect(screen.queryByText("P")).toBeNull();
  expect(screen.queryByLabelText(/Penulis Sintetis/)).toBeNull();
  fireEvent.press(screen.getByLabelText("Posting dari Anonim"));
  expect(onSelectPost).toHaveBeenCalledWith(post);
  expect(onOpenCrisis).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("Bantuan segera"));
  expect(onOpenCrisis).toHaveBeenCalledTimes(1);
});

it("masks anonymous detail without hiding public authors", () => {
  const view = render(<CommunityDetailView {...detail} />);
  expect(screen.getByText("Anonim")).toBeTruthy();
  expect(screen.queryByText("P")).toBeNull();
  expect(screen.queryByText(post.authorName)).toBeNull();
  view.rerender(<CommunityDetailView {...detail} post={{ ...post, isAnonymous: false }} />);
  expect(screen.getByText(post.authorName)).toBeTruthy();
});

it.each([true, false])("keeps help reachable on an empty list, error=%s", isError => {
  const help = jest.fn();
  render(<CommunityEmptyView onOpenCrisis={help} isError={isError} onCreatePost={jest.fn()} />);
  fireEvent.press(screen.getByText("Bantuan segera"));
  expect(help).toHaveBeenCalledTimes(1);
});

it("distinguishes loading and failed replies from an empty discussion", () => {
  const retry = jest.fn();
  const view = render(<CommunityDetailView {...detail} repliesLoading />);
  expect(screen.queryByText(/Tulis yang pertama/)).toBeNull();
  view.rerender(<CommunityDetailView {...detail} repliesFailed retryReplies={retry} />);
  expect(screen.queryByText(/Tulis yang pertama/)).toBeNull();
  fireEvent.press(screen.getByText("Coba lagi"));
  expect(retry).toHaveBeenCalledTimes(1);
  view.rerender(<CommunityDetailView {...detail} />);
  expect(screen.getByText(/Tulis yang pertama/)).toBeTruthy();
});

it("a late reply cannot clear a newer message or submit twice", async () => {
  let finish!: (value: boolean) => void;
  const send = jest.fn(() => new Promise<boolean>(resolve => { finish = resolve; }));
  render(<CommunityDetailView {...detail} onSendReply={send} />);
  const input = screen.getByPlaceholderText("Tulis balasan…");
  fireEvent.changeText(input, "A");
  fireEvent.press(screen.getByLabelText("Kirim balasan"));
  fireEvent.changeText(input, "B");
  fireEvent.press(screen.getByLabelText("Kirim balasan"));
  expect(send).toHaveBeenCalledTimes(1);
  await act(async () => { finish(true); });
  expect(screen.getByDisplayValue("B")).toBeTruthy();
});
