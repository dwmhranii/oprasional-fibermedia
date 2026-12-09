from PIL import Image
import math

files = {
    'full_face': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg',
    'tilted_up': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578772821_108e03fa.jpg',
    'earlier': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795575256016_57144189.jpg',
}

def is_skin(r, g, b):
    if r < 45 or g < 30 or b < 18 or r <= g or r <= b or r - g < 6: return False
    total = r + g + b
    nr, ng, nb = r/total, g/total, b/total
    if not (0.33 <= nr <= 0.58 and 0.24 <= ng <= 0.40 and 0.10 <= nb <= 0.34): return False
    cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128
    cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128
    return 130 <= cr <= 178 and 74 <= cb <= 133 and cb <= cr - 6

def eval_detector(img_crop):
    W, H = 160, 120
    px = img_crop.load()
    ls = []; sk = 0; tot = 0
    for y in range(round(H*0.16), round(H*0.84), 2):
        for x in range(round(W*0.22), round(W*0.78), 2):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            ls.append(lum)
            tot += 1
            if is_skin(r, g, b): sk += 1
    mean_l = sum(ls)/tot
    sd_l = math.sqrt(sum((v - mean_l)**2 for v in ls)/tot)
    csr = sk/tot

    corners = [(2,26,2,24), (132,156,2,24), (2,26,94,116), (132,156,94,116)]
    c_ratios = []
    for x1,x2,y1,y2 in corners:
        csk = 0; ctot = 0
        for y in range(y1, y2, 2):
            for x in range(x1, x2, 2):
                ctot += 1
                if is_skin(*px[x, y]): csk += 1
        c_ratios.append(csk/ctot)

    uniform_bg_corners = sum(1 for r in c_ratios if r > 0.45)
    # Uniform brown ceiling/wall: at least 3 corners are skin-colored AND (flat contrast < 20 OR all 4 corners >= 0.45)
    is_uniform_wall = (uniform_bg_corners >= 3 and sd_l < 20) or (min(c_ratios) >= 0.45 and sum(c_ratios)/4 >= csr * 0.85 and sd_l < 22)
    return {
        'csr': round(csr, 3),
        'sd_l': round(sd_l, 1),
        'corners': [round(c, 2) for c in c_ratios],
        'uniform_bg_corners': uniform_bg_corners,
        'is_uniform_wall': is_uniform_wall,
        'PASS': csr >= 0.14 and sd_l >= 10 and not is_uniform_wall
    }

for name, p in files.items():
    img = Image.open(p).convert('RGB')
    iw, ih = img.size
    crop = img.crop((int(iw*0.308), int(ih*0.293), int(iw*0.692), int(ih*0.789))).resize((160, 120))
    print(f"{name:12s}: {eval_detector(crop)}")

# Also crop pure brown wall from TL of full_face and pure white wall from TR of full_face
full_img = Image.open(files['full_face']).convert('RGB')
iw, ih = full_img.size
vcrop = full_img.crop((int(iw*0.308), int(ih*0.293), int(iw*0.692), int(ih*0.789))).resize((160, 120))
brown_wall = vcrop.crop((2, 2, 30, 80)).resize((160, 120))
white_wall = vcrop.crop((125, 2, 158, 80)).resize((160, 120))
print(f"{'brown_wall':12s}: {eval_detector(brown_wall)}")
print(f"{'white_wall':12s}: {eval_detector(white_wall)}")
