from PIL import Image
import math

path = 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg'
img = Image.open(path).convert('RGB')
iw, ih = img.size
crop = img.crop((int(iw*0.308), int(ih*0.293), int(iw*0.692), int(ih*0.789))).resize((160, 120))
px = crop.load()

def is_skin(r, g, b):
    if r < 45 or g < 30 or b < 18 or r <= g or r <= b or r - g < 6: return False
    total = r + g + b
    nr, ng, nb = r/total, g/total, b/total
    if not (0.33 <= nr <= 0.58 and 0.24 <= ng <= 0.40 and 0.10 <= nb <= 0.34): return False
    cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128
    cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128
    return 130 <= cr <= 178 and 74 <= cb <= 133 and cb <= cr - 6

for cname, (x1,x2,y1,y2) in [
    ('TL', (2,26,2,24)), ('TR', (132,156,2,24)),
    ('BL', (2,26,94,116)), ('BR', (132,156,94,116)),
    ('FACE_INNER', (56,104,35,88)),
]:
    ls = []
    sk = 0; tot = 0
    for y in range(y1, y2, 2):
        for x in range(x1, x2, 2):
            r, g, b = px[x, y]
            lum = 0.299*r + 0.587*g + 0.114*b
            ls.append(lum)
            tot += 1
            if is_skin(r, g, b): sk += 1
    mean = sum(ls)/len(ls)
    sd = math.sqrt(sum((v-mean)**2 for v in ls)/len(ls))
    mn, mx = min(ls), max(ls)
    print(f"{cname:10s}: skin={sk/tot:.3f}, meanL={mean:.1f}, stdDev={sd:.1f}, minL={mn:.1f}, maxL={mx:.1f}, range={mx-mn:.1f}, sampleRGB={px[(x1+x2)//2,(y1+y2)//2]}")
