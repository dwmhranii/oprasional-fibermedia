from PIL import Image
import math

files = {
    'full_face': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg',
    'tilted_up': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578772821_108e03fa.jpg',
    'earlier_screenshot': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795575256016_57144189.jpg',
}

def is_skin(r, g, b):
    if r < 45 or g < 30 or b < 18 or r <= g or r <= b or r - g < 6: return False
    total = r + g + b
    nr, ng, nb = r/total, g/total, b/total
    if not (0.33 <= nr <= 0.58 and 0.24 <= ng <= 0.40 and 0.10 <= nb <= 0.34): return False
    cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128
    cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128
    return 130 <= cr <= 178 and 74 <= cb <= 133 and cb <= cr - 6

def analyze_grid(px, W=160, H=120):
    # Find best candidate face window of size ~ 44x56 across the frame
    win_w, win_h = 44, 52
    best = None
    for wy in range(10, H - win_h - 6, 8):
        for wx in range(16, W - win_w - 16, 8):
            ls = []
            sk = 0
            tot = 0
            # also check upper eye band vs cheeks inside this candidate window
            eye_ls = []
            for y in range(wy, wy + win_h, 2):
                for x in range(wx, wx + win_w, 2):
                    r, g, b = px[x, y]
                    lum = 0.299*r + 0.587*g + 0.114*b
                    ls.append(lum)
                    tot += 1
                    if is_skin(r, g, b): sk += 1
                    if wy + int(win_h*0.18) <= y <= wy + int(win_h*0.48):
                        eye_ls.append(lum)
            skin_r = sk / tot
            mean_l = sum(ls) / tot
            sd = math.sqrt(sum((v - mean_l)**2 for v in ls) / tot)
            # dark pixels inside face (eyes/brows/lips): < mean_l * 0.7
            dark_r = sum(1 for v in ls if v < mean_l * 0.72) / tot
            # Score balances skin coverage + facial contrast
            score = skin_r * min(1.0, sd / 22.0) * (1.0 + min(0.5, dark_r * 2))
            if best is None or score > best['score']:
                best = {'wx': wx, 'wy': wy, 'skin_r': skin_r, 'mean_l': mean_l, 'sd': sd, 'dark_r': dark_r, 'score': score}
    return best

for name, p in files.items():
    img = Image.open(p).convert('RGB')
    iw, ih = img.size
    crop = img.crop((int(iw*0.308), int(ih*0.293), int(iw*0.692), int(ih*0.789))).resize((160, 120))
    px = crop.load()
    best = analyze_grid(px)
    # Check per-corner skin ratio
    corners = [(2,26,2,24), (132,156,2,24), (2,26,94,116), (132,156,94,116)]
    corner_ratios = []
    for x1,x2,y1,y2 in corners:
        sk = 0; tot = 0
        for y in range(y1, y2, 2):
            for x in range(x1, x2, 2):
                tot += 1
                if is_skin(*px[x, y]): sk += 1
        corner_ratios.append(round(sk/tot, 3))
    print(f"{name:20s}: best={best}, corners={corner_ratios}")
