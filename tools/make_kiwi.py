#!/usr/bin/env python3
"""키위 슬라임 원화 만들기 — 생성한 '키위 씨 박힌 슬라임' 그림에서 흰 배경을 떼고
512 슬라임 원화(자산)로 굽는다. tools/clean_slime.py 와 같은 규격(중앙 정렬·오브젝트
반지름 0.43·타원 페더)을 쓴다.

  python3 tools/make_kiwi.py
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import clean_slime as cs  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC_IMG = Path('/workspace/downloads/art/gen-kiwi-raw.png')
OUT = ROOT / 'assets' / 'art' / 'slime' / 'kiwi.webp'


def main():
    im = Image.open(SRC_IMG).convert('RGB').resize((cs.SIZE, cs.SIZE), Image.LANCZOS)
    rgb = np.asarray(im).astype(np.float32)
    mx = rgb.max(2)
    mn = rgb.min(2)
    sat = np.where(mx > 1, (mx - mn) / np.maximum(mx, 1), 0)
    val = mx / 255.0
    # 흰 배경 → 0, 오브젝트 → 255 (경계는 부드럽게)
    a = np.clip((sat - 0.012) / 0.05, 0, 1) * 0.75 + np.clip((0.985 - val) / 0.09, 0, 1) * 0.75
    alpha = np.clip(a, 0, 1) * 255
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1.2)
    ys, xs = np.nonzero(alpha > 120)
    geom = dict(cx=xs.mean(), cy=ys.mean(),
                r=float(np.percentile(np.hypot(xs - xs.mean(), ys - ys.mean()), 96)))
    rgb, alpha = cs.warp_to_center(rgb, alpha, geom)
    alpha = cs.feather(alpha)
    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)
    q, kb = cs.save_webp(out, OUT)
    print('kiwi.webp', OUT, 'objR', round(geom['r']), 'q', q, f'{kb:.1f}KB',
          'rim', cs.rim_color(out[:, :, :3], out[:, :, 3]))


if __name__ == '__main__':
    main()
