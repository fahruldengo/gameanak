#!/usr/bin/env python3
"""
Unduh FOTO ASLI dan SUARA ASLI hewan dari Wikipedia / Wikimedia Commons (lisensi bebas).
Dijalankan sekali di komputer Anda (butuh internet). Hanya pustaka standar Python 3.8+.

  python tools/download_animal_assets.py               # unduh yang belum ada
  python tools/download_animal_assets.py --force       # unduh ulang semua
  python tools/download_animal_assets.py --only sapi   # satu hewan saja
  python tools/download_animal_assets.py --list sapi   # lihat kandidat suara sapi
  python tools/download_animal_assets.py --pick sapi=3 # pakai kandidat suara nomor 3

Hasil:
  assets/img/animals/<id>.jpg      (lebar 1024px, sudah dioptimasi oleh Wikimedia)
  assets/audio/animals/<id>.mp3    (dipotong maks 7 detik bila ffmpeg terpasang)
  assets/credits.js                (pembuat & lisensi; tampil di menu Pengaturan > Kredit)

Ingin foto/suara lain? Isi tools/asset_overrides.json, contoh:
  { "sapi": { "photo_title": "Bali cattle", "sound_file": "File:Cow moo.ogg" } }
"""
import argparse, email.utils, json, os, random, re, shutil, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_JS = os.path.join(ROOT, "js", "data.js")
IMG_DIR = os.path.join(ROOT, "assets", "img", "animals")
SND_DIR = os.path.join(ROOT, "assets", "audio", "animals")
CREDITS = os.path.join(ROOT, "assets", "credits.js")
OVERRIDES = os.path.join(ROOT, "tools", "asset_overrides.json")
UA = os.environ.get("KLA_USER_AGENT", "KidsLearningAdventure/1.1 (educational project)")
WIKI = "https://en.wikipedia.org/w/api.php"
COMMONS = "https://commons.wikimedia.org/w/api.php"
FFMPEG = shutil.which("ffmpeg")

# Wikimedia meminta klien mengirim permintaan secara wajar.
# Jeda minimum antar-request; bisa diubah lewat KLA_REQUEST_DELAY.
REQUEST_DELAY = max(1.0, float(os.environ.get("KLA_REQUEST_DELAY", "2.0")))
MAX_RETRIES = 6
_last_request_at = 0.0


def _wait_before_request():
    global _last_request_at
    elapsed = time.monotonic() - _last_request_at
    if elapsed < REQUEST_DELAY:
        time.sleep(REQUEST_DELAY - elapsed)
    _last_request_at = time.monotonic()


def _retry_delay(headers, attempt):
    retry_after = headers.get("Retry-After") if headers else None
    if retry_after:
        try:
            return min(300.0, max(1.0, float(retry_after)))
        except ValueError:
            try:
                dt = email.utils.parsedate_to_datetime(retry_after)
                return min(300.0, max(1.0, dt.timestamp() - time.time()))
            except Exception:
                pass
    # Backoff eksponensial + jitter, maksimum 5 menit.
    return min(300.0, (5.0 * (2 ** attempt)) + random.uniform(0, 3))


def open_with_retry(req, timeout):
    for attempt in range(MAX_RETRIES + 1):
        _wait_before_request()
        try:
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as exc:
            retryable = exc.code in (429, 500, 502, 503, 504)
            if not retryable or attempt >= MAX_RETRIES:
                raise
            delay = _retry_delay(exc.headers, attempt)
            print(f"  Server membatasi permintaan (HTTP {exc.code}); coba lagi dalam {delay:.0f} detik...")
            exc.close()
            time.sleep(delay)
        except (urllib.error.URLError, TimeoutError) as exc:
            if attempt >= MAX_RETRIES:
                raise
            delay = min(120.0, 5.0 * (2 ** attempt) + random.uniform(0, 2))
            print(f"  Koneksi bermasalah ({exc}); coba lagi dalam {delay:.0f} detik...")
            time.sleep(delay)


def get_json(base, params):
    params = {**params, "format": "json", "formatversion": "2"}
    req = urllib.request.Request(base + "?" + urllib.parse.urlencode(params), headers={"User-Agent": UA})
    with open_with_retry(req, timeout=60) as r:
        return json.loads(r.read().decode())


def download(url, path):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    # Unduh ke file sementara agar unduhan gagal tidak meninggalkan file
    # parsial yang keliru dianggap sudah selesai pada eksekusi berikutnya.
    temp_path = path + ".part"
    try:
        with open_with_retry(req, timeout=120) as r, open(temp_path, "wb") as f:
            shutil.copyfileobj(r, f)
        os.replace(temp_path, path)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


def strip_html(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def file_meta(title):
    d = get_json(COMMONS, {"action": "query", "titles": title, "prop": "imageinfo", "iiprop": "extmetadata|url"})
    pages = d["query"]["pages"]
    if not pages or "imageinfo" not in pages[0]:
        return {}
    m = pages[0]["imageinfo"][0].get("extmetadata", {})
    return {
        "file": title,
        "url": pages[0]["imageinfo"][0].get("descriptionurl", ""),
        "artist": strip_html(m.get("Artist", {}).get("value", "")) or "Tidak diketahui",
        "license": strip_html(m.get("LicenseShortName", {}).get("value", "")),
    }


def fetch_photo(a, ov):
    title = ov.get("photo_title", a["wiki"])
    d = get_json(WIKI, {"action": "query", "titles": title, "redirects": 1, "prop": "pageimages",
                        "piprop": "thumbnail|name", "pithumbsize": 1024})
    page = d["query"]["pages"][0]
    if "thumbnail" not in page:
        raise RuntimeError(f"halaman Wikipedia '{title}' tidak punya foto utama")
    out = os.path.join(IMG_DIR, a["id"] + ".jpg")
    src = page["thumbnail"]["source"]
    if FFMPEG and not src.lower().endswith((".jpg", ".jpeg")):
        tmp = out + ".src"
        download(src, tmp)
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", tmp, "-q:v", "3", out], check=True)
        os.remove(tmp)
    else:
        download(src, out)
    return file_meta("File:" + page["pageimage"])


def sound_candidates(a, ov):
    if ov.get("sound_file"):
        titles = [ov["sound_file"]]
        d = get_json(COMMONS, {"action": "query", "titles": "|".join(titles), "prop": "videoinfo",
                               "viprop": "url|size|mime|derivatives"})
    else:
        d = get_json(COMMONS, {"action": "query", "generator": "search", "gsrnamespace": 6,
                               "gsrsearch": f'{ov.get("sound_query", a["soundQuery"])} filetype:audio',
                               "gsrlimit": 15, "prop": "videoinfo", "viprop": "url|size|mime|derivatives"})
    pages = sorted(d.get("query", {}).get("pages", []), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        vi = (p.get("videoinfo") or [{}])[0]
        if not vi.get("url"):
            continue
        dur = float(vi.get("duration") or 0)
        mp3 = next((x["src"] for x in vi.get("derivatives", []) if x.get("type", "").startswith("audio/mpeg")), None)
        if vi.get("mime") == "audio/mpeg":
            mp3 = vi["url"]
        out.append({"title": p["title"], "duration": dur, "mp3": mp3, "orig": vi["url"]})
    return out


def good(c):
    return 1.2 <= c["duration"] <= 40 or c["duration"] == 0


def fetch_sound(a, ov, pick=None):
    cands = sound_candidates(a, ov)
    if not cands:
        raise RuntimeError("tidak ada kandidat suara di Commons")
    if pick:
        c = cands[pick - 1]
    else:
        c = next((c for c in cands if good(c) and (c["mp3"] or FFMPEG)), None)
        if not c:
            raise RuntimeError("kandidat ada, tapi butuh ffmpeg untuk konversi (pasang ffmpeg)")
    out = os.path.join(SND_DIR, a["id"] + ".mp3")
    tmpdir = tempfile.mkdtemp()
    src = os.path.join(tmpdir, "src")
    try:
        download(c["mp3"] or c["orig"], src)
        if FFMPEG:
            # potong maks 7 detik, fade-out lembut, normalisasi volume, mono
            subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", src, "-t", "7",
                            "-af", "afade=t=out:st=6.4:d=0.6,loudnorm=I=-16:TP=-1.5", "-ac", "1",
                            "-b:a", "128k", out], check=True)
        else:
            shutil.copy(src, out)
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
    return file_meta(c["title"])


def load_credits():
    if not os.path.exists(CREDITS):
        return {}
    t = open(CREDITS, encoding="utf-8").read()
    return json.loads(t[t.index("=") + 1:].strip().rstrip(";"))


def save_credits(c):
    with open(CREDITS, "w", encoding="utf-8") as f:
        f.write("window.KLA_CREDITS = " + json.dumps(c, ensure_ascii=False, indent=2) + ";\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--list", default="", help="tampilkan kandidat suara untuk id hewan")
    ap.add_argument("--pick", default="", help="id=nomor, mis. sapi=3")
    a = ap.parse_args()

    src = open(DATA_JS, encoding="utf-8").read()
    data = json.loads(src[src.index("window.KLA_DATA =") + 17:].strip().rstrip(";"))
    animals = {x["id"]: x for x in data["animals"]}
    overrides = json.load(open(OVERRIDES, encoding="utf-8")) if os.path.exists(OVERRIDES) else {}
    credits = load_credits()
    os.makedirs(IMG_DIR, exist_ok=True); os.makedirs(SND_DIR, exist_ok=True)
    if not FFMPEG:
        print("Catatan: ffmpeg tidak ditemukan — suara tidak dipotong/dinormalisasi.\n")

    if a.list:
        for i, c in enumerate(sound_candidates(animals[a.list], overrides.get(a.list, {})), 1):
            print(f"{i:2}. {c['duration']:5.1f}s  {'mp3' if c['mp3'] else 'ogg'}  {c['title']}")
        return

    pick_id, pick_n = (a.pick.split("=") + [None])[:2] if a.pick else (None, None)
    print(f"Jeda antar-request: {REQUEST_DELAY:.1f} detik; retry maksimal: {MAX_RETRIES}.")
    ok_count = 0
    fail_count = 0
    for aid, an in animals.items():
        if (a.only and aid != a.only) or (pick_id and aid != pick_id):
            continue
        ov = overrides.get(aid, {})
        cr = credits.setdefault(aid, {"name": an["name"]})
        img = os.path.join(IMG_DIR, aid + ".jpg")
        snd = os.path.join(SND_DIR, aid + ".mp3")
        if not pick_id and (a.force or not os.path.exists(img)):
            try:
                cr["photo"] = fetch_photo(an, ov); print(f"✓ foto  {an['name']}")
            except Exception as e:
                print(f"✗ foto  {an['name']}: {e}")
        if pick_id or a.force or not os.path.exists(snd):
            try:
                cr["sound"] = fetch_sound(an, ov, int(pick_n) if pick_n else None)
                print(f"✓ suara {an['name']}  ({cr['sound'].get('file', '')})")
            except Exception as e:
                print(f"✗ suara {an['name']}: {e}")
        save_credits(credits)
    print("\nSelesai. Aset yang sudah ada akan dilewati saat script dijalankan ulang.")
    print("Buka aplikasi dan dengarkan tiap hewan; ganti yang kurang pas dengan --list / --pick.")


if __name__ == "__main__":
    main()
