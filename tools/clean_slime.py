#!/usr/bin/env python3
"""슬라임 원화 정리 — 바닥의 '흰 접시/그림자'를 떼고, 몸통에 자연스럽게 잇도록
가장자리를 부드럽게 만든다.

  python3 tools/clean_slime.py            # assets/art/slime/*.webp 갱신
  python3 tools/clean_slime.py --preview  # downloads/art/clean-preview.png 만 생성

원본(흰 접시가 붙은 v1.7.1 원화)은 저장소의 현재 파일이 아니라 v1.7.1 커밋에서 꺼내
ORIG 경로(/workspace/work/slime-src)에 두고 쓴다 — 두 번 돌려도 결과가 같게 하기 위해서다.
키위는 tools/make_kiwi.py 가 따로 굽는다.

하는 일
 1) 이미지 가장자리에 붙어 있는 '흰색·저채도' 영역(접시)을 찾아, 그 자리를
    가장 가까운 원화(오브젝트) 색으로 채운다 → 흰 판이 남지 않고 색이 이어진다.
 2) 오브젝트 무게중심·반지름을 재서 512 가운데로 옮기고 크기를 맞춘다.
 3) 타원 페더(가장자리 알파)를 구워 넣는다 — 몸통 클립에 걸려도 잘린 테가 안 보인다.
 4) 테두리 띠 평균색을 slime-rim.json 으로 남긴다(JS가 젤 가장자리 색을 잇는 데 쓴다).
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
# 원화 '판'(접시가 붙은 원본) — v1.7.1 커밋 973c7c0 의 assets/art/slime.
# 두 번 돌려도 결과가 같도록 원본은 저장소 밖에 두고 여기서 읽는다.
ORIG = Path('/workspace/work/slime-src')
SRC = ROOT / 'assets' / 'art' / 'slime'
OUT_JSON = ROOT / 'assets' / 'art' / 'slime-rim.json'
ART = Path('/workspace/downloads/art')

SIZE = 512
OBJ_R = 0.430          # 결과 캔버스에서 오브젝트 반지름 비율(프레임 대비)
FEATHER_IN = 0.84      # 오브젝트 반지름(OBJ_R=0.43) 기준 — 여기부터 알파가 줄기 시작
FEATHER_OUT = 1.00
WHITE_V, WHITE_S = 0.855, 0.105


def load(path):
    im = Image.open(path).convert('RGBA')
    return np.asarray(im).astype(np.float32)


def white_mask(rgb, alpha):
    mx = rgb.max(2)
    mn = rgb.min(2)
    sat = np.where(mx > 1, (mx - mn) / np.maximum(mx, 1), 0)
    val = mx / 255.0
    # 완전 투명 픽셀도 '배경'으로 묶어야 접시가 이미지 가장자리와 이어진다
    return (alpha <= 0.02) | ((alpha > 0.02) & (val > WHITE_V) & (sat < WHITE_S))


def border_plate(whitem):
    """이미지 가장자리와 붙어 있는 흰 영역만 '접시'로 본다 (오브젝트 속 흰 하이라이트 제외)"""
    m = whitem.astype(np.uint8)
    n, lab = cv2.connectedComponents(m, 8)
    if n <= 1:
        return np.zeros_like(whitem)
    border = set(np.unique(np.concatenate([
        lab[0, :], lab[-1, :], lab[:, 0], lab[:, -1]]))) - {0}
    return np.isin(lab, list(border)) & whitem


def object_geom(platem, alpha):
    a = alpha / 255.0
    obj = ((a > 0.5) & ~platem).astype(np.uint8)
    obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(obj, 8)
    if n <= 1:
        return None
    k = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    m = lab == k
    ys, xs = np.nonzero(m)
    cx, cy = xs.mean(), ys.mean()
    d = np.hypot(xs - cx, ys - cy)
    return dict(cx=cx, cy=cy, r=float(np.percentile(d, 97)),
                area=int(m.sum()), frac=m.sum() / (SIZE * SIZE))


def nearest_fill(rgb, target, source):
    """target 픽셀을 가장 가까운 source 픽셀 색으로 채운다"""
    if target.sum() == 0 or source.sum() == 0:
        return rgb
    zeros = (~source).astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels(zeros, cv2.DIST_L2, 5,
                                                labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
    flat = labels.ravel()
    zl = flat[(zeros == 0).ravel()]
    zx = xs.ravel()[zeros.ravel() == 0]
    zy = ys.ravel()[zeros.ravel() == 0]
    order = np.argsort(zl)
    zl, zx, zy = zl[order], zx[order], zy[order]
    uniq, idx = np.unique(zl, return_index=True)
    lut_x = np.zeros(int(labels.max()) + 2, np.int64)
    lut_y = np.zeros(int(labels.max()) + 2, np.int64)
    lut_x[uniq] = zx[idx]
    lut_y[uniq] = zy[idx]
    sel = target.ravel()
    out = rgb.copy()
    out.reshape(-1, 3)[sel] = rgb[lut_y[flat[sel]], lut_x[flat[sel]]]
    return out


def warp_to_center(rgb, alpha, geom):
    s = (OBJ_R * SIZE) / max(1.0, geom['r'])
    M = np.array([[s, 0, SIZE / 2 - s * geom['cx']],
                  [0, s, SIZE / 2 - s * geom['cy']]], np.float32)
    rgba = np.dstack([rgb, alpha])
    out = cv2.warpAffine(rgba, M, (SIZE, SIZE), flags=cv2.INTER_AREA,
                         borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    return out[:, :, :3], out[:, :, 3]


def ring_frac(g):
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    return np.hypot(xs - g['cx'], ys - g['cy']) / max(1.0, g['r'])


def feather(alpha):
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    r = np.hypot(xs - SIZE / 2 + 0.5, ys - SIZE / 2 + 0.5) / (OBJ_R * SIZE)
    t = np.clip((r - FEATHER_IN) / (FEATHER_OUT - FEATHER_IN), 0, 1)
    return alpha * (1 - (t * t * (3 - 2 * t)))


def rim_color(rgb, alpha):
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    r = np.hypot(xs - SIZE / 2 + 0.5, ys - SIZE / 2 + 0.5) / (OBJ_R * SIZE)
    sel = (r > 0.74) & (r < 0.96) & (alpha > 170)
    if sel.sum() < 200:
        sel = (r > 0.5) & (r < 1.0) & (alpha > 170)
    if sel.sum() < 50:
        return None
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in np.clip(rgb[sel].mean(0), 0, 255))


def smooth_mask(rgb, alpha):
    """매끈한 영역 — 접시(판)는 질감이 없고, 오브젝트는 광·요철로 국소 분산이 크다"""
    gray = cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    m = cv2.blur(gray, (7, 7))
    m2 = cv2.blur(gray * gray, (7, 7))
    std = np.sqrt(np.maximum(m2 - m * m, 0))
    return (std < 3.0) | (alpha <= 0.02)


def clean(rgb, alpha):
    a = alpha / 255.0
    plate_w = border_plate(white_mask(rgb, alpha))
    plate_s = border_plate(smooth_mask(rgb, alpha))
    plate = plate_w | plate_s
    # 오브젝트가 너무 많이 지워지면(흰 오브젝트) 색 기준만 쓴다
    vis = (a > 0.4).sum()
    if vis and ((a > 0.5) & ~plate).sum() < 0.34 * vis:
        plate = plate_w
    geom = object_geom(plate, alpha)
    weak = geom is None or geom['frac'] < 0.20
    if weak:
        # 흰 오브젝트(펄)처럼 색·요철로 오브젝트를 못 가르는 경우 —
        # 접시를 떼지 않고 알파 경계만 다듬는다 (흰 접시도 흰 오브젝트라 티가 덜하다)
        ys, xs = np.nonzero(alpha > 0.35)
        cx, cy = xs.mean(), ys.mean()
        r = 0.5 * max(xs.max() - xs.min(), ys.max() - ys.min()) * 0.94
        geom = dict(cx=cx, cy=cy, r=r, area=len(xs), frac=0.0)
    # 오브젝트 안쪽(0.80R)은 건드리지 않고, 그 바깥 띠에 남은 접시만 정리한다
    rf = ring_frac(geom)
    if weak:
        plate = np.zeros_like(plate)
    source = (a > 0.6) & (rf < 0.90) & ~plate
    target = plate & (rf > 0.74) & (rf < 1.40) & (a > 0.25)
    rgb = nearest_fill(rgb, target, source)
    alpha = alpha * (1 - 0.62 * target.astype(np.float32))
    rgb, alpha = warp_to_center(rgb, alpha, geom)
    if weak:
        alpha = feather(alpha)
        out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)
        return out, rim_color(out[:, :, :3], out[:, :, 3]), geom
    # 워프 뒤에도 캔버스 가장자리에 남은 접시 흔적 한 번 더
    a2 = alpha / 255.0
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
    rr = np.hypot(xs - SIZE / 2, ys - SIZE / 2) / (OBJ_R * SIZE)
    p2 = border_plate(smooth_mask(rgb, alpha) | white_mask(rgb, alpha))
    t2 = p2 & (rr > 0.78) & (rr < 1.35) & (a2 > 0.22)
    rgb = nearest_fill(rgb, t2, (a2 > 0.55) & (rr < 0.92) & ~p2)
    alpha = alpha * (1 - 0.55 * t2.astype(np.float32))
    # 마지막 — 오브젝트 바깥에 남은 '무채색 그림자'(접시의 부드러운 그늘)를 색으로 덮는다.
    #   채도가 거의 없는 회색 띠는 재료색이 아니므로 가까운 원화 색으로 바꾼다.
    a3 = alpha / 255.0
    mx = rgb.max(2); mn = rgb.min(2)
    sat = np.where(mx > 1, (mx - mn) / np.maximum(mx, 1), 0)
    neutral = ((sat < 0.075) | ((sat < 0.34) & (mx < 235))) & (a3 > 0.15) & (rr > 0.66)
    rgb = nearest_fill(rgb, neutral, (a3 > 0.55) & ~neutral)
    alpha = alpha * (1 - 0.55 * neutral.astype(np.float32))
    # 바깥 띠를 재료색(0.5~0.78R 고리)으로 수렴 — 접시 그림자의 회색 기를 지운다
    a4 = alpha / 255.0
    ring = (rr > 0.46) & (rr < 0.78) & (a4 > 0.9)
    if ring.sum() > 400:
        mat = np.median(rgb[ring], axis=0)
        t = np.clip((rr - 0.78) / (1.02 - 0.78), 0, 1)
        t = t * t * (3 - 2 * t) * 0.80
        rgb = rgb * (1 - t[:, :, None]) + mat[None, None, :] * t[:, :, None]
    alpha = feather(alpha)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)
    return out, rim_color(out[:, :, :3], out[:, :, 3]), geom


def save_webp(arr, path, budget_kb=29.5):
    q = 92
    for q in (92, 88, 84, 80, 74, 68, 60, 52):
        Image.fromarray(arr, 'RGBA').save(path, 'WEBP', quality=q, method=4)
        kb = path.stat().st_size / 1024
        if kb <= budget_kb:
            return q, kb
    # 그래도 크면 알파 페더 잡음을 살짝 눌러 다시
    soft = cv2.GaussianBlur(arr[:, :, :3], (0, 0), 0.7)
    for q in (68, 60, 52, 44):
        Image.fromarray(np.dstack([soft, arr[:, :, 3]]).astype(np.uint8), 'RGBA').save(
            path, 'WEBP', quality=q, method=4)
        kb = path.stat().st_size / 1024
        if kb <= budget_kb:
            return q, kb
    return q, path.stat().st_size / 1024


def main():
    preview = '--preview' in sys.argv
    src_dir = ORIG if ORIG.exists() else SRC
    # 키위는 tools/make_kiwi.py 가 따로 굽는다(새 질감 원화) — 여기서 덮지 않는다
    ids = sorted(p.stem for p in src_dir.glob('*.webp') if p.stem != 'kiwi')
    rims, tiles = {}, []
    for sid in ids:
        p = src_dir / f'{sid}.webp'
        out_p = SRC / f'{sid}.webp'
        rgba = load(p)
        arr, rim, geom = clean(rgba[:, :, :3], rgba[:, :, 3])
        rims[sid] = rim
        tiles.append((sid, arr))
        if not preview:
            q, kb = save_webp(arr, out_p)
            print(f'{sid:12s} rim={rim} objR={geom["r"]:.0f} q={q} {kb:.1f}KB')
    if not preview:
        OUT_JSON.write_text(json.dumps(rims, ensure_ascii=False, indent=1) + '\n')
        print('rim json →', OUT_JSON)
    S, cols = 170, 8
    rws = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * S, rws * (S + 16)), (247, 240, 250))
    dr = ImageDraw.Draw(sheet)
    for i, (sid, arr) in enumerate(tiles):
        im = Image.fromarray(arr, 'RGBA').resize((S, S), Image.LANCZOS)
        bg = Image.new('RGBA', (S, S), (247, 240, 250, 255))
        bg.alpha_composite(im)
        x, y = (i % cols) * S, (i // cols) * (S + 16)
        sheet.paste(bg.convert('RGB'), (x, y))
        dr.text((x + 4, y + S + 2), sid, fill=(40, 40, 50))
    sheet.save(ART / 'clean-preview.png')
    print('preview →', ART / 'clean-preview.png')


if __name__ == '__main__':
    main()
