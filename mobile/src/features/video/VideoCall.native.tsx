import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Mic, MicOff, PhoneOff, SwitchCamera, Video, VideoOff } from "lucide-react-native";
import { RTCView } from "react-native-webrtc";
import { VideoSession, type CallView } from "./VideoSession.native";

export function VideoCall({roomId, name}: {roomId: string; name: string}) {
  const session = useRef<VideoSession>();
  const [call, setCall] = useState<CallView>({phase: "idle"});
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  const [front, setFront] = useState(true);
  useEffect(() => {
    const current = new VideoSession(roomId, setCall);
    session.current = current;
    return () => current.dispose();
  }, [roomId]);
  useEffect(() => {
    setMic(true);
    setCamera(true);
    setFront(true);
  }, [call.local]);

  const launchLabel = call.message
    ? call.message + " Ketuk untuk menelepon lagi."
    : "Panggilan video";
  const launch = (
    <Pressable accessibilityRole="button" accessibilityLabel={launchLabel} accessibilityLiveRegion="polite"
      style={styles.launch} onPress={() => session.current?.start()}>
      <Video size={19} color="#493679" />
      <Text style={styles.launchLabel}>{launchLabel}</Text>
    </Pressable>
  );

  const audio = call.local?.getAudioTracks()[0];
  const video = call.local?.getVideoTracks()[0];
  const end = () => session.current?.finish();
  const incoming = call.phase === "incoming";
  return (
    <View collapsable={false}>
      {launch}
      <Modal visible={call.phase !== "idle"} animationType="fade" onRequestClose={end}>
      <View style={styles.screen} accessibilityViewIsModal>
        {call.remote && <RTCView style={StyleSheet.absoluteFill} objectFit="contain" streamURL={call.remote.toURL()} />}
        {call.local && camera && <RTCView style={styles.preview} zOrder={1} mirror={front}
          objectFit="cover" streamURL={call.local.toURL()} />}
        <View style={styles.header}>
          <Text style={styles.name}>{name}</Text>
          <Text accessibilityLiveRegion="polite" style={styles.status}>{incoming ? "Panggilan video masuk" :
            call.phase === "ringing" ? "Memanggil…" :
            call.phase === "connected" && call.remote ? "Tersambung" : "Menghubungkan…"}</Text>
          {audio && !mic && <Text accessibilityLiveRegion="polite" style={styles.status}>Mikrofon nonaktif</Text>}
          {video && !camera && <Text accessibilityLiveRegion="polite" style={styles.status}>Kamera nonaktif</Text>}
        </View>
        {incoming && <Text style={styles.hint}>Saat Anda menerima, kamera dan mikrofon akan diaktifkan untuk sesi ini.</Text>}
        <View style={styles.controls}>
          {incoming && <Pressable style={[styles.control, styles.accept]} accessibilityRole="button"
            accessibilityHint="Aktifkan kamera dan mikrofon untuk panggilan ini"
            onPress={() => session.current?.accept()}><Text style={styles.status}>Terima</Text></Pressable>}
          {audio && <Pressable accessibilityRole="button" accessibilityLabel={mic ? "Matikan mikrofon" : "Aktifkan mikrofon"}
            style={styles.control} onPress={() => { audio.enabled = !mic; setMic(audio.enabled); }}>
            {mic ? <Mic color="white" /> : <MicOff color="white" />}
          </Pressable>}
          {video && <>
            <Pressable accessibilityRole="button" accessibilityLabel={camera ? "Matikan kamera" : "Aktifkan kamera"}
              style={styles.control} onPress={() => { video.enabled = !camera; setCamera(video.enabled); }}>
              {camera ? <Video color="white" /> : <VideoOff color="white" />}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={front ? "Gunakan kamera belakang" : "Gunakan kamera depan"}
              accessibilityState={{ disabled: !camera }} disabled={!camera}
              style={[styles.control, !camera && styles.disabled]} onPress={() => { video._switchCamera(); setFront(!front); }}>
              <SwitchCamera color="white" />
            </Pressable>
          </>}
          <Pressable accessibilityRole="button" accessibilityLabel={incoming ? "Tolak" : "Akhiri panggilan"}
            style={[styles.control, styles.end]} onPress={end}>
            {incoming ? <Text style={styles.status}>Tolak</Text> : <PhoneOff color="white" />}
          </Pressable>
        </View>
      </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  launch: { minHeight: 48, backgroundColor: "#f3effa", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18 },
  launchLabel: { color: "#493679", fontWeight: "600", flexShrink: 1, paddingVertical: 8 },
  screen: { flex: 1, backgroundColor: "#171427", alignItems: "center", justifyContent: "space-between", paddingVertical: 52 },
  header: { alignItems: "center", backgroundColor: "#171427CC", padding: 12, borderRadius: 16 },
  name: { fontSize: 19, fontWeight: "600", color: "white" },
  status: { color: "white", fontSize: 16 },
  hint: { textAlign: "center", color: "white", paddingHorizontal: 34, fontSize: 16, lineHeight: 24 },
  preview: { position: "absolute", top: 146, right: 14, width: 104, height: 148 },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.5 },
  control: { paddingHorizontal: 16, minHeight: 56, minWidth: 56, alignItems: "center", justifyContent: "center", borderRadius: 30, backgroundColor: "#453e60" },
  accept: { backgroundColor: "#127457" },
  end: { backgroundColor: "#be304b" },
});
