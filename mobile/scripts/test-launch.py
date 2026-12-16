"""Single assisted Android QA run. No build, credentials, or direct Core requests."""
import json
import os
import re
import secrets
import signal
import socket
import subprocess as sp
import sys
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path


def utc():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


os.umask(0o077)
os.chdir(Path(__file__).resolve().parent.parent)
out = Path("coverage/launch") / utc().replace(":", "-")
out.mkdir(parents=True)
results = []
package = "id.seraphany.app"
patient = os.getenv("QA_PATIENT_DEVICE", "emulator-5560")
doctor = os.getenv("QA_PRACTITIONER_DEVICE", "emulator-5562")
dashboard = "https://muammarzaki.grafana.net/api/public/dashboards/e2ae72109983418280e4624c73751181"


def record(name, state, **details):
    results.append(dict(step=name, status=state, utc=utc(), **details))
    (out / "report.json").write_text(json.dumps(results, indent=2))
    print(name, state, flush=True)


def local(name, *args):
    print("Menjalankan", name, flush=True)
    try:
        with (out / (name + ".log")).open("w") as log:
            rc = sp.run(args, stdout=log, stderr=sp.STDOUT, timeout=1800).returncode
        record(name, "PASS" if rc == 0 else "FAIL", exitCode=rc)
    except (OSError, sp.TimeoutExpired) as error:
        record(name, "BLOCKED", reason=type(error).__name__)


def checks():
    local("typescript", "tsc", "--noEmit", "--noUnusedLocals", "--noUnusedParameters")
    local("contracts-routes", "npm", "run", "audit")
    local("knip", "knip")
    local("jest", "jest", "--runInBand", "--coverage", "--coverageReporters=json-summary",
          "--coverageReporters=text-summary", "--coverageDirectory=" + str(out))
    try:
        data = json.loads((out / "coverage-summary.json").read_text())
        pct = float(data["total"]["lines"]["pct"])
        record("coverage", "PASS" if pct >= 70 else "FAIL", percent=pct)
        critical = [row["lines"] for path, row in data.items() if re.search(
            r"/src/features/(matching|payment|consultation|session-results|follow-up|prescription|referral)/", path)]
        total = sum(row["total"] for row in critical)
        pct = 100 * sum(row["covered"] for row in critical) / total
        record("critical-features", "PASS" if pct >= 85 else "FAIL", percent=round(pct, 2))
    except (OSError, KeyError, ValueError, TypeError, ZeroDivisionError):
        record("coverage-data", "BLOCKED")


def observe(stop, start):
    failures = samples = 0
    events = set()
    while True:
        final = stop.wait(30)
        end = utc()
        window = {"from": start, "to": end}
        window["raw"] = window.copy()
        query = {"refId": "A", "queryType": "range", "maxDataPoints": 1000, "intervalMs": 10000}
        body = json.dumps({"queries": [query], "range": window, "timeRange": window,
                           "intervalMs": 10000, "maxDataPoints": 1000}).encode()
        for panel in (1, 2):
            try:
                req = urllib.request.Request(f"{dashboard}/panels/{panel}/query", body,
                                             {"Content-Type": "application/json"})
                with urllib.request.urlopen(req, timeout=10) as response:
                    result = json.load(response)["results"]["A"]
                if result.get("error"):
                    raise ValueError()
                for frame in result["frames"]:
                    cols = frame["data"]["values"]
                    for stamp, line in zip(cols[1], cols[2]):
                        status = re.search(r'"status_code"\s*:\s*([45]\d\d)', str(line))
                        route = re.search(r'"route"\s*:\s*"(/[a-zA-Z/:-]+)"', str(line))
                        if status and isinstance(stamp, (float, int)):
                            events.add((stamp, route[1] if route else "unknown", status[1]))
                samples += 1
            except Exception:
                failures += 1
        if final:
            break
        start = end
    record("grafana", "BLOCKED" if failures or not samples else "REVIEW" if events else "PASS",
           failedQueries=failures, samples=samples, uncorrelatedHttpErrors=sorted(events))


def adb(device, *args):
    return sp.run(["adb", "-s", device, *args], capture_output=True,
                  timeout=20, check=True).stdout.decode(errors="replace")


def screen(device):
    raw = adb(device, "exec-out", "uiautomator", "dump", "/dev/tty")
    xml = ET.fromstring(raw[raw.index("<hierarchy"):raw.index("</hierarchy>")+12])
    return " ".join(node.get(key, "") for node in xml.iter("node")
                    if node.get("package") == package and node.get("password") != "true"
                    for key in ("text", "content-desc"))


def checkpoint(name, instruction, *expectations):
    print("\n" + instruction)
    while True:
        answer = input("Enter untuk membaca layar, b jika terhambat, f jika gagal > ").strip().lower()
        if answer in ("b", "f"):
            record(name, "BLOCKED" if answer == "b" else "FAIL")
            return False
        if answer:
            continue
        try:
            snapshots = {device: screen(device) for device, _ in expectations}
            if all(re.search(pattern, snapshots[device], re.I) for device, pattern in expectations):
                record(name, "OBSERVED")
                return True
            print("Tampilan belum cocok. Tampilkan bagian yang diminta pada kedua perangkat terkait.")
        except (OSError, sp.SubprocessError, ValueError, ET.ParseError):
            print("Layar tidak terbaca. Coba lagi atau tandai terhambat.")


def scenario(kind, person, practitioner):
    marker = "QA" + secrets.token_hex(4)
    p, d = patient, doctor
    def step(label, *args):
        return checkpoint(kind + "/" + label, *args)

    if not step("triage", f"Masuk sebagai {person} dan {practitioner}. Praktisi buka Kasus baru. "
                "Pasien pilih Mulai Konsultasi lalu mulai triase baru.",
                (p, "Pertanyaan 1 dari 9|Periksa Jawaban"), (d, "Kasus baru|Siap")):
        return
    if not step("matching", "Selesaikan triase QA baru "
                "sesuai peran dan terima kasus QA itu saja. Tampilkan nama pasangan setelah matching.",
                (p, practitioner), (d, person)):
        return
    if not step("checkout", "Buka pembayaran sesi baru, pilih BCA VA dan tampilkan instruksi.",
                (p, "Virtual Account Bank BCA|BCA Virtual Account"), (p, r"Rp\.?\s*[0-9]")):
        return
    sandbox = ("Bayar hanya di https://sandbox.duitku.com/payment/demo/demosuccesstransaction.aspx "
               "setelah merchant Seraphany Staging, VA dan nominal cocok. ")
    if not step("room", sandbox + "Kembali ke aplikasi dan masuk ruang pada kedua akun.",
                (p, "Tulis pesan|Kirim pesan"), (d, "Tulis pesan|Kirim pesan")):
        return
    step("chat", f"Kirim {marker}P dari pasien dan balas {marker}D dari praktisi.",
         (p, marker+"D"), (d, marker+"P"))
    step("draft", f"Akhiri sesi, isi saran dengan penanda {marker}H. Buka keputusan klinis dan rencana perawatan, "
         "simpan draf, tutup paksa aplikasi praktisi lalu buka kembali editor.", (d, marker+"H"))
    doc = "rujukan" if kind == "psychologist" else "resep"
    step("editor", "Buka formulir " + doc + " sesuai akun QA.",
         (d, "Kota tujuan|Cari fasilitas" if doc == "rujukan" else "Nama obat|Cari obat"))
    if not step("result", "Lengkapi dokumen QA sesuai kewenangan, rekomendasikan tindak lanjut dan kirim hasil. "
                "Buka hasil baru di pasien dan tampilkan saran.", (p, marker+"H"), (p, practitioner)):
        return
    step("document", "Tampilkan surat yang diterbitkan atau kode tebus pada hasil sesi tersebut.",
         (p, "Buka surat rujukan" if doc == "rujukan" else "Kode tebus apotek"))
    if not step("recommendation", "Kembali ke hasil yang sama. Tampilkan tombol penjadwalan.",
                (p, "Pilih Jadwal Lanjutan"), (p, marker+"H")):
        return
    if not step("hold", "Pilih jam, kembali dari checkout dan buka status jadwal sesi tersebut.",
                (p, "Menunggu pembayaran"), (p, "Lanjutkan pembayaran")):
        return
    if step("follow-checkout", "Lanjutkan pembayaran dan tampilkan VA baru.",
            (p, "Virtual Account Bank BCA|BCA Virtual Account"), (p, r"Rp\.?\s*[0-9]")):
        step("confirmation", sandbox + "Buka kembali jadwal yang baru dibayar.",
             (p, "Jadwal (lanjutan )?terkonfirmasi"), (p, practitioner))


def android():
    if not sys.stdin.isatty() or patient == doctor:
        record("android", "BLOCKED", reason="interactive terminal and two distinct emulators required")
        return
    devices = (patient, doctor)
    for device in devices:
        if not re.fullmatch(r"emulator-\d+", device) or "DEBUGGABLE" not in adb(
                device, "shell", "dumpsys", "package", package):
            record("android", "BLOCKED", reason="missing debug app", device=device)
            return
        if "tcp:8081 " in adb(device, "reverse", "--list"):
            record("android", "BLOCKED", reason="port already forwarded", device=device)
            return
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 8081))
    env = dict(os.environ, CI="1", EXPO_PUBLIC_API_BASE_URL="https://api.staging.seraphany.id/core")
    forwarded = []
    with open(os.devnull, "w") as sink:
        metro = sp.Popen(["expo", "start", "--localhost", "--port", "8081"], env=env,
                         stdout=sink, stderr=sink, start_new_session=True)
    try:
        for _ in range(90):
            time.sleep(1)
            if metro.poll() is not None:
                raise RuntimeError("Metro")
            try:
                with urllib.request.urlopen("http://127.0.0.1:8081/status", timeout=2) as response:
                    if b"packager-status:running" in response.read():
                        break
            except OSError:
                continue
        else:
            raise TimeoutError()
        for device in devices:
            adb(device, "reverse", "--no-rebind", "tcp:8081", "tcp:8081")
            forwarded.append(device)
            adb(device, "shell", "am", "start", "-n", package + "/.MainActivity")
        stop = threading.Event()
        watcher = threading.Thread(target=observe, args=(stop, utc()))
        watcher.start()
        try:
            print("Pastikan staging dan muat ulang Metro sebelum masuk dengan akun uji.")
            scenario("psychologist", "Sari Dewi", "Laras Utami")
            scenario("psychiatrist", "Raka Pratama", "Fajar Nugraha")
        finally:
            stop.set()
            watcher.join()
    finally:
        if metro.poll() is None:
            os.killpg(metro.pid, signal.SIGTERM)
        for device in forwarded:
            sp.run(["adb", "-s", device, "reverse", "--remove", "tcp:8081"], capture_output=True)


print("Laporan", out / "report.json", flush=True)
try:
    checks()
    android()
except (EOFError, KeyboardInterrupt, OSError, RuntimeError, sp.SubprocessError) as error:
    record("interrupted", "BLOCKED", reason=type(error).__name__)
sys.exit(1 if any(row["status"] not in ("PASS", "OBSERVED") for row in results) else 0)
