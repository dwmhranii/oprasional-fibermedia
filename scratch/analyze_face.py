from PIL import Image
import math

files = {
    'full_face': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578770389_fef33723.jpg',
    'tilted_up': 'C:/Users/Maharani/.gemini/antigravity/brain/d348c2c3-72aa-49bb-896e-76200f5201c3/.user_uploaded/media_1795578772821_108e03fa.jpg',
}

def is_skin(r, g, b):
    if r < 45 or g < 30 or b < 18: return False, 'dark'
    if r <= g or r <= b: return False, 'r<=gb'
    if r - g < 6: return False, f'r-g={r-g}'
    total = r + g + b
    nr, ng, nb = r/total, g/total, b/total
    if nr < 0.33 or nr > 0.58: return False, f'nr={nr:.2f}'
    if ng < 0.24 or ng > 0.40: return False, f'ng={ng:.2f}'
    if nb < 0.10 or nb > 0.34: return False, f'nb={nb:.2f}'
    cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128
    cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128
    if cr < 130 or cr > 178: return False, f'cr={cr:.1f}'
    if cb < 74 or cb > 133: return False, f'cb={cb:.1f}'
    if cb > cr - 6: return False, f'cb>cr-6 ({cb:.1f} vs {cr:.1f})'
    return True, 'ok'

for name, path in files.items():
    img = Image.open(path).convert('RGB')
    iw, ih = img.size
    # Viewfinder crop
    vx1, vx2 = int(iw * 0.308), int(iw * 0.692)
    vy1, vy2 = int(ih * 0.293), int(ih * 0.789)
    crop = img.crop((vx1, vy1, vx2, vy2)).resize((160, 120))
    W, H = 160, 120
    px = crop.load()

    centerSampled = 0
    centerSkin = 0
    sumL = 0.0
    sumL2 = 0.0
    leftSkin, leftCount = 0, 0
    rightSkin, rightCount = 0, 0

    for y in range(round(H * 0.16), round(H * 0.84), 2):
        for x in range(round(W * 0.22), round(W * 0.78), 2):
            r, g, b = px[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            sumL += lum
            sumL2 += lum * lum
            centerSampled += 1
            ok, _ = is_skin(r, g, b)
            if ok:
                centerSkin += 1
            if round(H * 0.48) <= y <= round(H * 0.70):
                if round(W * 0.25) <= x <= round(W * 0.45):
                    leftCount += 1
                    if ok: leftSkin += 1
                if round(W * 0.55) <= x <= round(W * 0.75):
                    rightCount += 1
                    if ok: rightSkin += 1

    meanL = sumL / centerSampled
    stdDevL = math.sqrt(max(0, sumL2 / centerSampled - meanL * meanL))
    csr = centerSkin / centerSampled

    corners = [(2,26,2,24), (W-28,W-4,2,24), (2,26,H-26,H-4), (W-28,W-4,H-26,H-4)]
    cs, ck = 0, 0
    for minX, maxX, minY, maxY in corners:
        for cy in range(minY, maxY, 2):
            for cx in range(minX, maxX, 2):
                r, g, b = px[cx, cy]
                cs += 1
                ok, _ = is_skin(r, g, b)
                if ok: ck += 1

    print(f"=== {name} ===")
    print(f"meanL={meanL:.1f}, stdDevL={stdDevL:.1f}, centerSkinRatio={csr:.3f}, cornerSkinRatio={ck/cs:.3f}, leftSkin={leftSkin/leftCount:.3f}, rightSkin={rightSkin/rightCount:.3f}")
    # sample face center points
    for sx, sy in [(75, 45), (75, 55), (75, 65), (75, 75), (70, 62), (82, 62), (75, 95), (75, 105)]:
        r, g, b = px[sx, sy]
        print(f"  pt({sx},{sy}) rgb=({r},{g},{b}) -> {is_skin(r, g, b)}")
