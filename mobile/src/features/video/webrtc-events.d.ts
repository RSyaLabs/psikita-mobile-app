// react-native-webrtc 124 does not ship the EventTarget declaration its peer extends.
import type { MediaStream, RTCIceCandidate } from "react-native-webrtc";

declare module "react-native-webrtc" {
  interface RTCPeerConnection {
    addEventListener(type: "track", listener: (event: { streams: MediaStream[] }) => void): void;
    addEventListener(type: "icecandidate", listener: (event: { candidate: RTCIceCandidate | null }) => void): void;
    addEventListener(type: "connectionstatechange", listener: () => void): void;
  }
}
