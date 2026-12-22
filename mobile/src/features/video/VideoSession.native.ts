import { AppState, PermissionsAndroid, Platform } from "react-native";
import { MediaStream, mediaDevices, RTCPeerConnection, RTCIceCandidate } from "react-native-webrtc";
import { consultationService } from "@/api/consultation.service";
import { chatSocketClient } from "@/services/chat-socket";
import type { CallSignal } from "@/services/callSignal";

export type CallView = {
  phase: "idle" | "incoming" | "ringing" | "connecting" | "connected";
  local?: MediaStream;
  remote?: MediaStream;
  message?: string;
};

export class VideoSession {
  private id = "";
  private state: CallView = { phase: "idle" };
  private peer?: RTCPeerConnection;
  private abort?: AbortController;
  private timeout?: ReturnType<typeof setTimeout>;
  private candidates: RTCIceCandidate[] = [];
  private queue = Promise.resolve();
  private permissionRequest?: string;
  private foreground = AppState.currentState === "active";
  private readonly unsubscribe: () => void;
  private readonly appState;

  constructor(private room: string, private render: (view: CallView) => void) {
    this.unsubscribe = chatSocketClient.subscribeCall((roomId, signal) => {
      if (room !== roomId) return;
      if (!signal || signal.type === "end") {
        if (this.id && (!signal || signal.callId === this.id)) {
          this.finish(signal ? "Panggilan berakhir." : "Koneksi terputus. Silakan hubungi kembali.", false);
        }
        return;
      }
      if (!this.foreground) return;
      if (signal.type === "invite") {
        if (!this.id) this.begin(signal.callId, "incoming");
        else if (signal.callId !== this.id) chatSocketClient.sendCall(room, {type: "end", callId: signal.callId});
        return;
      }
      if (signal.callId !== this.id) return;
      this.queue = this.queue.then(() => this.receive(signal)).catch(() => {
        if (signal.callId === this.id) this.finish("Panggilan gagal tersambung. Coba lagi.");
      });
    });
    this.appState = AppState.addEventListener("change", status => {
      this.foreground = status === "active";
      if (status === "background" && this.id && this.permissionRequest !== this.id) this.finish("Panggilan diakhiri saat aplikasi ditinggalkan.");
    });
  }

  private update(change: Partial<CallView>) {
    this.state = { ...this.state, ...change };
    this.render(this.state);
  }

  private begin(callId: string, phase: "incoming" | "ringing") {
    this.id = callId;
    this.update({ phase, message: undefined });
    this.timeout = setTimeout(() => this.finish("Panggilan tidak terjawab."), 45000);
  }

  start() {
    if (this.id || !this.foreground) return;
    this.begin(Date.now().toString(36) + Math.random().toString(36).slice(2), "ringing");
    this.send({ type: "invite", callId: this.id });
  }

  private send(signal: CallSignal) {
    if (signal.callId === this.id && !chatSocketClient.sendCall(this.room, signal)) {
      this.finish("Chat belum tersambung. Coba lagi sebentar.", false);
    }
  }

  accept() {
    if (this.state.phase === "incoming") void this.prepare(false);
  }

  private async prepare(caller: boolean) {
    const callId = this.id;
    this.update({ phase: "connecting" });
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => this.finish("Panggilan gagal tersambung. Coba lagi."), 45000);
    const abort = this.abort = new AbortController();
    try {
      const config = await consultationService.getIceServers(this.room, abort.signal);
      if (abort.signal.aborted) return;
      if (!Array.isArray(config.iceServers)) throw new Error("ICE");
      if (Platform.OS === "android") {
        // Android presents its permission dialog in another Activity.
        this.permissionRequest = callId;
        const { CAMERA, RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;
        const grants = await PermissionsAndroid.requestMultiple([CAMERA, RECORD_AUDIO]);
        if (abort.signal.aborted) return;
        this.permissionRequest = undefined;
        if (grants[CAMERA] !== "granted" || grants[RECORD_AUDIO] !== "granted") {
          this.finish("Izinkan kamera dan mikrofon di pengaturan untuk menelepon.");
          return;
        }
        if (!this.foreground) {
          await new Promise(resolve => setTimeout(resolve, 500));
          if (abort.signal.aborted) return;
          if (!this.foreground) return this.finish();
        }
      }
      const local = await mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480, frameRate: 20 }, audio: true,
      });
      if (abort.signal.aborted) return local.release();
      this.update({ local });
      if (!local.getAudioTracks().length || !local.getVideoTracks().length) {
        this.finish("Izinkan kamera dan mikrofon untuk melakukan panggilan.");
        return;
      }
      const peer = this.peer = new RTCPeerConnection({ iceServers: config.iceServers });
      peer.addEventListener("track", event => {
        if (this.peer === peer && event.streams[0]) this.update({ remote: event.streams[0] });
      });
      peer.addEventListener("icecandidate", event => {
        if (this.peer === peer && event.candidate) {
          this.send({ type: "candidate", callId, ...event.candidate.toJSON() });
        }
      });
      peer.addEventListener("connectionstatechange", () => {
        if (this.peer !== peer) return;
        if (peer.connectionState === "connected") {
          clearTimeout(this.timeout);
          this.update({ phase: "connected" });
        } else if (peer.connectionState === "disconnected") {
          clearTimeout(this.timeout);
          this.update({ phase: "connecting" });
          this.timeout = setTimeout(() => this.finish("Koneksi panggilan terputus."), 12000);
        } else if (peer.connectionState === "failed") this.finish("Panggilan gagal tersambung. Coba lagi.");
      });
      for (const track of local.getTracks()) peer.addTrack(track, local);
      if (!caller) return this.send({ type: "accept", callId });
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      this.send({ type: "offer", callId, sdp: offer.sdp });
    } catch (err) {
      if (callId === this.id) this.finish(err instanceof Error && /permission|allowed/i.test(err.message)
        ? "Izinkan akses kamera dan mikrofon di pengaturan perangkat."
        : "Panggilan tidak dapat dimulai. Periksa kamera, mikrofon, dan koneksi.");
    }
  }

  private async receive(signal: CallSignal) {
    if (signal.callId !== this.id) return;
    if (signal.type === "accept" && this.state.phase === "ringing") return this.prepare(true);
    const peer = this.peer;
    if (!peer) return;
    if (signal.type === "candidate") {
      const candidate = new RTCIceCandidate(signal);
      if (peer.remoteDescription) await peer.addIceCandidate(candidate);
      else if (this.candidates.length < 128) this.candidates.push(candidate);
      return;
    }
    if (signal.type !== "offer" && signal.type !== "answer") return;
    if (peer.remoteDescription || (signal.type === "offer" ? !!peer.localDescription : !peer.localDescription)) return;
    await peer.setRemoteDescription({type: signal.type, sdp: signal.sdp});
    if (peer !== this.peer) return;
    for (const candidate of this.candidates.splice(0)) await peer.addIceCandidate(candidate);
    if (signal.type === "offer") {
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      this.send({ type: "answer", callId: signal.callId, sdp: answer.sdp });
    }
  }

  finish(message?: string, notify = true) {
    if (this.id && notify) chatSocketClient.sendCall(this.room, { type: "end", callId: this.id });
    this.id = "";
    this.permissionRequest = undefined;
    clearTimeout(this.timeout);
    this.abort?.abort();
    const peer = this.peer;
    this.peer = undefined;
    peer?.close();
    this.state.local?.release();
    this.candidates = [];
    this.queue = Promise.resolve();
    this.state = { phase: "idle", message };
    this.render(this.state);
  }

  dispose() {
    this.unsubscribe();
    this.appState.remove();
    this.finish();
  }
}
