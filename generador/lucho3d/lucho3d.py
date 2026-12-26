"""Video vertical de Lucho en 3D (escena navideña) con la voz de ElevenLabs.

Uso:
  python3 lucho3d.py --audio voz.mp3 --palabras palabras.json --out salida.mp4
  python3 lucho3d.py --palabras palabras.json --out muestra.mp4 --preview   (sin audio: boca simulada)
"""
import argparse, json, os, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lucho"))
import lucho_video as LV  # fuentes, limpieza de audio, envolvente y subtítulos

FPS, LEAD, END = 30, 0.8, 2.4
W, H = 1080, 1920
HOPS = [["felices", 0.85, 1.0]]


def norm(w):
    return w.lower().strip("¡¿!?.,:;")


def at(words, prefix, end=False, k=0):
    hits = [w for w in words if norm(w[0]).startswith(prefix)]
    return hits[k][2 if end else 1]


def cues_from(words):
    return {
        "wave1End": at(words, "lucho", True), "gracias": at(words, "gracias"),
        "disfruta": at(words, "disfruta"), "disfrutaEnd": at(words, "fiestas", True),
        "descansa": at(words, "descansa"), "descansaEnd": at(words, "descansa", True),
        "recarga": at(words, "recarga"), "recargaEnd": at(words, "pila", True),
        "volvemos": at(words, "volvemos"), "volvemosEnd": at(words, "todo", True),
        "nos": at(words, "nos"), "nosEnd": at(words, "pronto", True),
        "felices": at(words, "felices"),
        # caminatas: A -> B, B -> C, C -> D
        "walk1s": at(words, "gracias"), "walk1e": at(words, "año", True),
        "walk2s": at(words, "recarga"), "walk2e": at(words, "enero", True),
        "walk3s": at(words, "nos"), "walk3e": at(words, "pronto", True),
    }


def fake_env(words, dur):
    n = int(dur * FPS); env = np.zeros(n)
    for _, a, b in words:
        i0 = int(a * FPS); i1 = max(i0 + 2, int(b * FPS))
        for i in range(i0, min(i1, n)):
            env[i] = 0.3 + 0.55 * np.sin((i - i0) * 0.55) ** 2
    return env


def draw_text_outline(d, xy, text, font, fill, outline=LV.DARK, r=4):
    x, y = xy
    for dx in range(-r, r + 1, 2):
        for dy in range(-r, r + 1, 2):
            if dx or dy:
                d.text((x + dx, y + dy), text, font=font, fill=outline)
    d.text((x, y), text, font=font, fill=fill)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio"); ap.add_argument("--palabras", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--preview", action="store_true"); ap.add_argument("--cuadros", help="solo estos cuadros (prueba), ej. 30,200")
    a = ap.parse_args()
    words = json.load(open(a.palabras, encoding="utf-8"))
    tmp = tempfile.mkdtemp(prefix="lucho3d_")
    wav = None
    if a.audio and not a.preview:
        wav = os.path.join(tmp, "voz.wav")
        off = LV.speech_bounds(a.audio)[0]
        LV.clean_audio(a.audio, wav, tts=True)
        env, dur = LV.envelope(wav)
    else:
        off, dur = 0.0, words[-1][2] + 0.3
        env = fake_env(words, dur)
    rel = [[w, s - off, e - off] for w, s, e in words]
    total = LEAD + dur + END
    k = np.ones(9) / 9
    envS = np.convolve(env, k, mode="same")
    cfg = {"lead": LEAD, "total": total, "fps": FPS, "env": [round(float(x), 3) for x in env], "envS": [round(float(x), 3) for x in envS],
           "cues": cues_from(rel), "hops": HOPS}
    cfgp = os.path.join(tmp, "cfg.json"); json.dump(cfg, open(cfgp, "w"))
    frames = os.path.join(tmp, "cuadros")
    envv = dict(os.environ)
    if a.cuadros: envv["FRAMES"] = a.cuadros
    subprocess.run(["node", os.path.join(HERE, "render.js"), cfgp, frames], check=True, env=envv)

    # ---- textos encima del 3D ----
    subs = [(s + int(LEAD * FPS), e + int(LEAD * FPS), txt) for s, e, txt in LV.subs_from_words(words, off, 1.0)]
    f_sub, f_big, f_handle = LV.F(LV.POP_B, 60), LV.F(LV.POP_B, 112), LV.F(LV.INT_SB, 46)
    t_end = LEAD + rel[-1][2] + 0.15
    names = sorted(os.listdir(frames))
    if a.cuadros:
        for nm in names:
            i = int(nm[:5]); img = overlay(Image.open(os.path.join(frames, nm)).convert("RGBA"), i, subs, t_end, f_sub, f_big, f_handle)
            img.convert("RGB").save(os.path.splitext(a.out)[0] + f"-{i:05d}.png")
        shutil.rmtree(tmp); return
    vid = os.path.join(tmp, "video.mp4")
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                          "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", vid], stdin=subprocess.PIPE)
    for nm in names:
        i = int(nm[:5])
        img = overlay(Image.open(os.path.join(frames, nm)).convert("RGBA"), i, subs, t_end, f_sub, f_big, f_handle)
        p.stdin.write(img.convert("RGB").tobytes())
    p.stdin.close(); assert p.wait() == 0
    if wav:
        ms = int(LEAD * 1000)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", vid, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                        "-af", f"adelay={ms}:all=1,apad", "-t", f"{total:.2f}", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", a.out], check=True)
    else:
        shutil.move(vid, a.out)
    shutil.rmtree(tmp)


def overlay(img, i, subs, t_end, f_sub, f_big, f_handle):
    t = i / FPS
    d = ImageDraw.Draw(img, "RGBA")
    if t < t_end:
        cur = [s for s in subs if s[0] <= i < s[1]]
        if cur:
            lines = LV.wrap(cur[0][2], f_sub, 880, d)
            lh = 76; bh = lh * len(lines) + 44
            bw = max(d.textlength(ln, font=f_sub) for ln in lines) + 80
            y0 = 1560 - bh / 2
            d.rounded_rectangle((W / 2 - bw / 2, y0, W / 2 + bw / 2, y0 + bh), radius=34, fill=(10, 40, 29, 200))
            for k, ln in enumerate(lines):
                w = d.textlength(ln, font=f_sub)
                d.text((W / 2 - w / 2, y0 + 18 + k * lh), ln, font=f_sub, fill=LV.LIME if k == 0 else LV.WHITE)
    else:
        u = min(1.0, (t - t_end) / 0.45)
        s = 1 + 0.18 * np.sin(u * np.pi) if u < 1 else 1.0
        s = s * (0.6 + 0.4 * u) if u < 1 else 1.0
        lay = Image.new("RGBA", (W, 300), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
        txt = "¡Felices fiestas!"; w = ld.textlength(txt, font=f_big)
        draw_text_outline(ld, (W / 2 - w / 2, 80), txt, f_big, LV.LIME, r=6)
        lay = lay.resize((int(W * s), int(300 * s)), Image.LANCZOS)
        lay.putalpha(lay.getchannel("A").point(lambda v: int(v * min(1, u * 1.6))))
        img.alpha_composite(lay, (int(W / 2 - lay.width / 2), int(330 - lay.height / 2)))
        hl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); hd = ImageDraw.Draw(hl)
        LV.pill(hd, W / 2, 1500, LV.HANDLE, f_handle, LV.DARK, LV.LIME, padx=44, h=96)
        hl.putalpha(hl.getchannel("A").point(lambda v: int(v * u)))
        img = Image.alpha_composite(img, hl)
    return img


if __name__ == "__main__":
    main()
