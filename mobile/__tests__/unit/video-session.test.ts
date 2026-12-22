import { AppState, PermissionsAndroid, Platform } from "react-native";
import { mediaDevices } from "react-native-webrtc";
import { VideoSession } from "@/features/video/VideoSession.native";
import { chatSocketClient } from "@/services/chat-socket";
import { envelope, eventFor } from "@/services/callSignal";

jest.mock("@/api/consultation.service", () => ({
  consultationService: { getIceServers: jest.fn(async () => ({ iceServers: [] })) },
}));
jest.mock("@/services/chat-socket", () => ({
  chatSocketClient: { subscribeCall: jest.fn(() => jest.fn()), sendCall: jest.fn(() => true) },
}));
jest.mock("react-native-webrtc", () => ({
  mediaDevices: { getUserMedia: jest.fn() },
  RTCPeerConnection: jest.fn(() => ({ addEventListener: jest.fn(), addTrack: jest.fn(), close: jest.fn() })),
}));

const subscribe = jest.mocked(chatSocketClient.subscribeCall);
const send = jest.mocked(chatSocketClient.sendCall);
const media = jest.mocked(mediaDevices.getUserMedia);
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  AppState.currentState = "active";
});
afterEach(() => jest.useRealTimers());

it("scopes invitations to the joined room and never captures media before consent", () => {
  const render = jest.fn();
  const session = new VideoSession("room", render);
  const receive = subscribe.mock.calls[0][0];
  const invite = { type: "invite", callId: "A" } as const;
  receive("other", invite);
  expect(render).not.toHaveBeenCalled();
  receive("room", invite);
  expect(render).toHaveBeenCalledWith(expect.objectContaining({phase: "incoming"}));
  receive("room", {type: "end", callId: "old"});
  expect(render).toHaveBeenCalledTimes(1);
  session.finish();
  expect(send).toHaveBeenCalledWith("room", {type: "end", callId: "A"});
  expect(media).not.toHaveBeenCalled();
  session.dispose();
});

it("times out a missed call without opening the microphone", () => {
  const render = jest.fn();
  const session = new VideoSession("room", render);
  session.start();
  jest.advanceTimersByTime(46000);
  expect(media).not.toHaveBeenCalled();
  expect(render).toHaveBeenLastCalledWith(expect.objectContaining({phase: "idle"}));
  session.dispose();
});

it("releases a camera that opens after hangup", async () => {
  const release = jest.fn();
  const session = new VideoSession("room", jest.fn());
  media.mockImplementationOnce(async () => {
    session.finish();
    return Object.assign(Object.create(null), { release });
  });
  subscribe.mock.calls[0][0]("room", {type:"invite",callId:"A"});
  session.accept();
  await jest.advanceTimersByTimeAsync(1);
  expect(release).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalledWith("room", expect.objectContaining({type:"accept"}));
  session.dispose();
});

it("routes SDP and candidates and rejects incomplete offers", () => {
  expect(eventFor({ type:"answer", callId:"A", sdp:"answer" })).toBe("webrtc_answer");
  expect(eventFor({ type:"candidate", callId:"A", candidate:"ice" })).toBe("webrtc_ice_candidate");
  expect(envelope.safeParse({roomId:"room",signal:{type:"offer",callId:"A"}}).success).toBe(false);
});

it("keeps the call during the Android permission prompt and stops on actual background", async () => {
  const original = Platform.OS;
  const release = jest.fn();
  const state = jest.spyOn(AppState, "addEventListener");
  const request = jest.spyOn(PermissionsAndroid, "requestMultiple");
  try {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    const session = new VideoSession("room", jest.fn());
    const change = state.mock.calls[0][1] as (value: string) => void;
    request.mockImplementationOnce(async permissions => {
      change("background");
      change("active");
      return Object.assign(Object.create(null), Object.fromEntries(permissions.map(key => [key, "granted"])));
    });
    media.mockResolvedValueOnce(Object.assign(Object.create(null), {
      getAudioTracks: () => [{}], getVideoTracks: () => [{}], getTracks: () => [], release,
    }));
    subscribe.mock.calls[0][0]("room", {type:"invite", callId:"A"});
    session.accept();
    await jest.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith("room", {type:"accept", callId:"A"});
    change("background");
    expect(release).toHaveBeenCalledTimes(1);
    session.dispose();
  } finally {
    state.mockRestore();
    request.mockRestore();
    Object.defineProperty(Platform, "OS", { configurable: true, value: original });
  }
});
