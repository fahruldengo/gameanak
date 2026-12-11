#!/usr/bin/env python3
"""
Generate semua Voice Over (MP3) dari ElevenLabs — dijalankan SEKALI di komputer Anda.

  python tools/generate_vo.py --dry-run      # hitung klip & karakter, tanpa memakai kredit
  python tools/generate_vo.py                # buat file yang belum ada
  python tools/generate_vo.py --only letter- # hanya kunci yang diawali "letter-"
  python tools/generate_vo.py --force        # buat ulang semuanya

API key dibaca dari tools/.env (tidak ikut di-upload, sudah di .gitignore).
Hasil: assets/audio/vo/<kunci>.mp3 — aplikasi tinggal memutar file ini.
Hanya memakai pustaka standar Python 3.8+ (tanpa pip install).
"""
import argparse, json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JS = os.path.join(ROOT, "js", "data.js")
OUT_DIR = os.path.join(ROOT, "assets", "audio", "vo")
ENV = os.path.join(ROOT, "tools", ".env")


def load_env():
    env = {}
    if os.path.exists(ENV):
        for line in open(ENV, encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    env.update({k: v for k, v in os.environ.items() if k.startswith("ELEVENLABS_")})
    return env


def load_vo():
    src = open(DATA_JS, encoding="utf-8").read()
    start = src.index("window.KLA_DATA =") + len("window.KLA_DATA =")
    body = src[start:].strip().rstrip(";")
    return json.loads(body)["vo"]


def tts(text, env):
    voice = env["ELEVENLABS_VOICE_ID"]
    fmt = env.get("ELEVENLABS_OUTPUT_FORMAT", "mp3_44100_128")
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format={fmt}"
    payload = {
        "text": text,
        "model_id": env.get("ELEVENLABS_MODEL", "eleven_multilingual_v2"),
        "voice_settings": {
            "stability": float(env.get("ELEVENLABS_STABILITY", "0.45")),
            "similarity_boost": float(env.get("ELEVENLABS_SIMILARITY", "0.8")),
            "style": float(env.get("ELEVENLABS_STYLE", "0.35")),
            "use_speaker_boost": True,
            "speed": float(env.get("ELEVENLABS_SPEED", "0.9")),  # tempo lambat untuk anak
        },
    }
    if env.get("ELEVENLABS_LANGUAGE_CODE"):
        payload["language_code"] = env["ELEVENLABS_LANGUAGE_CODE"]
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST", headers={
        "xi-api-key": env["ELEVENLABS_API_KEY"],
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    })
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:300]
            if e.code == 429 and attempt < 3:
                time.sleep(3 * (attempt + 1)); continue
            raise SystemExit(f"\nElevenLabs error {e.code}: {msg}")
        except urllib.error.URLError as e:
            if attempt < 3:
                time.sleep(2); continue
            raise SystemExit(f"\nKoneksi gagal: {e}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", default="", help="awalan kunci, mis. animal- / letter- / number- / praise-")
    a = ap.parse_args()

    vo = load_vo()
    items = [(k, t) for k, t in vo.items() if k.startswith(a.only)]
    todo = [(k, t) for k, t in items if a.force or not os.path.exists(os.path.join(OUT_DIR, k + ".mp3"))]
    chars = sum(len(t) for _, t in todo)
    print(f"{len(items)} klip cocok, {len(todo)} perlu dibuat, total {chars} karakter.")
    if a.dry_run or not todo:
        return

    env = load_env()
    for need in ("ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"):
        if not env.get(need):
            sys.exit(f"{need} belum diisi. Salin tools/.env.example menjadi tools/.env lalu isi.")

    os.makedirs(OUT_DIR, exist_ok=True)
    for i, (k, t) in enumerate(todo, 1):
        print(f"[{i}/{len(todo)}] {k}: {t[:60]}{'...' if len(t) > 60 else ''}")
        audio = tts(t, env)
        with open(os.path.join(OUT_DIR, k + ".mp3"), "wb") as f:
            f.write(audio)
        time.sleep(0.3)

    manifest = sorted(f[:-4] for f in os.listdir(OUT_DIR) if f.endswith(".mp3"))
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f)
    print(f"Selesai. {len(manifest)} file MP3 di assets/audio/vo/")


if __name__ == "__main__":
    main()
