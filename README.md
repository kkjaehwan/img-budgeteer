# img-budgeteer

img-budgeteer is a Node.js image processing tool that automatically generates multi-size, multi-format images (JPEG, WebP, AVIF) while staying within a defined size budget.  
It’s built with `sharp` and optimized for responsive image pipelines (for example, `<picture>` / `srcset` setups).

---

## Features

- Multi-size generation  
  Generates responsive variants from 160px up to 2880px wide (`xxs` → `2xl`).

- Budget-aware compression  
  Dynamically adjusts quality, color depth, and even width to fit under a per-size byte budget.

- Multi-format output  
  Creates JPEG (or PNG), WebP, and AVIF versions for each size.

- Adaptive resizing  
  If the file is still too large, it will reduce width step by step and retry with higher quality at the new width.

- Folder-based pipeline  
  Reads from `/source/[subfolder]` and writes to `/public/images/[subfolder]`.

---

## Installation

```bash
git clone https://github.com/kkjaehwan/img-budgeteer.git
cd img-budgeteer
npm install
```

Requirements:

- Node.js (LTS recommended)
- `sharp` (installed by `npm install`)
- Local folders `source/` and `public/images/`

---

## Usage

1. Put your original images here:

   source/
   ├─ landscape/
   │ ├─ forest.jpg
   │ └─ mountain.png
   └─ portraits/
   └─ smile.jpg

2. Run the script:

```bash
node generate-images.js
```

3. Output will be generated here:

   public/
   └─ images/
   ├─ landscape/
   │ ├─ forest.xxs.jpg
   │ ├─ forest.xxs.webp
   │ ├─ forest.xxs.avif
   │ ├─ forest.sm.jpg
   │ ├─ forest.sm.webp
   │ ├─ forest.sm.avif
   │ └─ ...
   └─ portraits/
   └─ smile.md.avif
   (etc.)

---

## License

MIT © 2025 Jaehwan Kim

---

# img-budgeteer (Korean)

img-budgeteer 는 Node.js 기반 이미지 파이프라인 도구입니다.  
원본 이미지를 다양한 해상도(160px ~ 2880px)로 리사이즈하고, JPEG / WebP / AVIF 포맷으로 변환하면서, 각 해상도별 용량 예산(바이트 단위)을 최대한 지키도록 자동으로 압축합니다.  
`sharp` 라이브러리를 사용하며 `<picture>` / `srcset` 같은 반응형 이미지 구성을 위한 사전 빌드 단계에 최적화되어 있습니다.

---

## 주요 기능

- 다중 사이즈 출력  
  `xxs`, `tiny`, `thumb`, `sm`, `md`, `lg`, `xl`, `2xl` 등 미리 정의된 가로폭으로 여러 버전을 한 번에 생성합니다.

- 용량 예산 기반 압축  
  해상도별 허용 용량 안에 들도록 품질(quality), 색상 수, 너비를 자동 조정합니다.

- 멀티 포맷 변환  
  각 사이즈마다 JPEG(or PNG), WebP, AVIF 파일을 모두 생성합니다.

- 폴더 단위 파이프라인  
  `/source/[하위폴더]/` 안의 이미지를 읽어서 `/public/images/[같은 하위폴더]/` 로 결과를 떨어뜨립니다.

---

## 설치

```bash
git clone https://github.com/kkjaehwan/img-budgeteer.git
cd img-budgeteer
npm install
```

---

## 사용 방법

```bash
node generate-images.js
```

결과는 `/public/images/[subfolder]/` 아래에 생성됩니다.

---

## 라이선스

MIT © 2025 Jaehwan Kim
