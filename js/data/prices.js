/* ============================================================
 * PRICE DATA — USD street prices
 * Layer: prices. Separate so a live price API (stage 2) can
 * replace this file without touching hardware or benchmarks.
 * confidence: low — curated street prices, refresh planned.
 * ============================================================ */

window.BCP = window.BCP || {};

window.BCP.prices = {
  meta: {
    layer: "prices",
    currency: "USD",
    asOf: "2026-11 (current-gen GPUs) / 2026-11-25 (AM5 Ryzen 9000/7000 + Core Ultra Plus CPUs) / 2025-Q3 (older CPUs and GPUs)",
    confidence: "medium for current-gen GPU and current-gen AMD CPU (verified listings); low for the rest",
    source: "2026-11-29 additions (64 CPUs, 35 GPUs) use curated estimates: new parts scaled from verified neighbours, old parts typical used prices (low confidence). Cheapest qualifying in-stock Newegg listing per model, Nov 23, 2026, via techfuelhq.com GPU street price index (current-gen GPUs; RTX 5090 excluded - its listings fall outside the index's accepted price band); current-gen AMD CPUs refreshed 2026-11-25 from Micro Center holiday pricing (via wccftech, Nov 19 2026) and Amazon/Newegg listings (Tom's Hardware and Club386, Nov 2026); curated 2025-Q3 snapshots for Intel and older cards. Live feeds planned for stage 2"
  },
  cpu: {
    "r9-3900x": 220, "r7-3700x": 120, "r5-3600": 80,
    "i9-11900k": 280, "i5-11400f": 100, "i9-10900k": 250, "i7-10700k": 180, "i5-10400f": 90,
    "r9-9950x": 470, "r9-9900x": 300, "r7-9800x3d": 380, "r7-9700x": 250,
    "r5-9600x": 160, "r9-7950x": 400, "r9-7900x": 399, "r7-7800x3d": 320,
    "r7-7700x": 200, "r5-7600x": 150, "r5-7600": 160,
    // X3D + Core Ultra Plus additions, current street 2026-11-25 (Micro Center / Amazon / Newegg holiday listings)
    "r7-9850x3d": 400, "r9-9950x3d": 580, "r9-9950x3d2": 770, "r9-9900x3d": 400,
    "r9-7950x3d": 550, "r9-7900x3d": 527, "r7-7700x3d": 280, "r5-7600x3d": 249,
    "u7-270kp": 233, "u5-250kp": 170,
    "r9-5950x": 549, "r9-5900x": 349, "r7-5800x3d": 329, "r7-5800x": 249,
    "r7-5700x3d": 249, "r5-5600x": 159, "r5-5600": 135,
    "u9-285k": 589, "u7-265k": 394, "u5-245k": 309,
    "i9-14900k": 569, "i7-14700k": 409, "i5-14600k": 319, "i5-14400f": 199,
    "i9-13900k": 489, "i7-13700k": 369, "i5-13600k": 289, "i5-13400f": 179,
    "i9-12900k": 389, "i7-12700k": 289, "i5-12600k": 209, "i5-12400f": 149,
    // Legacy desktop parts: typical used-market prices (estimates), added 2026-11-25
    "i7-7700k": 90, "i7-7700": 80, "i7-6700k": 75, "i7-6700": 65, "i5-7500": 40, "i5-7400": 35, "i5-6500": 30, "i3-7100": 25, "i3-6100": 20, "g4560": 18, "i9-9900k": 220, "i7-9700k": 160, "i7-8700k": 110, "i7-8700": 95, "i5-9600k": 90, "i5-9400f": 55, "i5-8400": 45, "i3-9100f": 35, "i3-8100": 30, "i7-4790k": 55, "i7-4790": 45, "i7-4770": 40, "e3-1231v3": 35, "i5-4690": 30, "i5-4590": 25, "i5-4460": 20, "i3-4170": 15, "i7-3770": 30, "i7-2600k": 28, "i5-3470": 18, "r7-2700x": 110, "r7-2700": 85, "r7-1700": 60, "r5-2600": 50, "r5-1600": 40, "r5-5500": 70, "r5-4500": 60, "r3-4100": 50, "r5-3400g": 55, "r3-3200g": 45, "r5-2400g": 40, "r3-2200g": 35, "athlon-3000g": 25, "fx-8350": 30, "fx-6300": 20,
    // Added 2026-11-29: curated estimates (new-part prices scaled from verified neighbours, old parts typical used prices)
    "r5-5600g": 120, "r5-5600gt": 130, "r5-5500gt": 110, "r7-5700g": 170, "r7-5700x": 160, "r7-5700": 140, "r9-5900xt": 280, "r5-3600x": 80, "r7-3800x": 120, "r9-3950x": 250, "r3-3100": 55, "r3-3300x": 90, "r5-2600x": 60, "r7-1800x": 70, "r5-1600x": 50, "r5-7500f": 140, "r7-7700": 250, "r9-7900": 350, "r5-8400f": 130, "r5-8500g": 150, "r5-8600g": 190, "r7-8700f": 250, "r7-8700g": 280, "r5-9600": 190, "i3-12100f": 80, "i3-12100": 110, "i3-13100f": 100, "i3-14100f": 105, "i5-12600": 190, "i5-13500": 230, "i5-14500": 240, "i7-12700": 280, "i7-13700": 330, "i7-14700": 350, "u5-225": 220, "u5-225f": 200, "u5-235": 260, "u7-265": 380, "u7-265kf": 375, "i3-10100f": 60, "i7-10700f": 150, "i5-10600k": 150, "i5-11600k": 150, "i7-11700k": 190, "g6400": 50, "i5-9400": 70, "i7-9700": 130, "i5-8600k": 80, "i5-8500": 70, "g5400": 35
  },
  gpu: {
    // Verified Nov 23, 2026 (Newegg listings via techfuelhq GPU street price index)
    "rtx-5080": 2200, "rtx-5070ti": 1440, "rtx-5070": 900,
    "rtx-5060ti": 800, "rx-9070xt": 980, "rx-9070": 935, "rx-9060xt": 750, "rx-9070gre": 730,
    // Older models: 2025-Q3 curated snapshots, likely higher now (2026 market runs well above MSRP)
    "rtx-4090": 1599, "rtx-4080s": 999, "rtx-4070tis": 789, "rtx-4070s": 589,
    "rtx-4070": 539, "rtx-4060ti": 379, "rtx-4060": 289, "rtx-5060": 299, "rtx-5050": 249,
    "rtx-3090": 999, "rtx-3080": 649, "rtx-3070": 449, "rtx-3060ti": 369, "rtx-3060": 289,
    "rx-7900xtx": 899, "rx-7900xt": 699, "rx-7800xt": 499, "rx-7700xt": 419,
    "rx-7600": 269, "rx-6900xt": 749, "rx-6800xt": 599, "rx-6700xt": 429, "rx-6600": 229,
    "arc-b580": 249, "arc-b570": 219, "arc-a770": 279,
    "rtx-3090ti": 800, "rtx-4070ti": 650, "rtx-3080ti": 500, "rtx-3070ti": 330, "rtx-3050": 180,
    "rx-6950xt": 550, "rx-6750xt": 330, "rx-7600xt": 330, "rx-6600xt": 210, "rx-6650xt": 230,
    "rtx-2080ti": 350, "rtx-2080s": 280, "rtx-2070s": 230, "rtx-2060": 140, "gtx-1660s": 120,
    "gtx-1660ti": 130, "gtx-1080ti": 200, "rx-5700xt": 180, "rx-5600xt": 140, "rx-580": 80,
    // Legacy desktop cards: typical used-market prices (estimates), added 2026-11-25. Laptop GPUs have no retail price ("—").
    "rtx-2070": 200, "rtx-2060s": 170, "gtx-1080": 140, "gtx-1070ti": 120, "gtx-1070": 100, "gtx-1060-6gb": 70, "gtx-1060-3gb": 60, "gtx-1050ti": 55, "gtx-1050": 45, "gtx-1660": 90, "gtx-1650s": 100, "gtx-1650": 80, "gtx-980ti": 110, "gtx-980": 70, "gtx-970": 60, "gtx-960": 40, "gtx-950": 35, "gtx-750ti": 30, "rx-vega64": 190, "rx-vega56": 160, "rx-5500xt-8gb": 130, "rx-5500xt-4gb": 110, "rx-590": 90, "rx-580-4gb": 70, "rx-570-8gb": 70, "rx-570-4gb": 60, "rx-480-8gb": 75, "rx-470": 55, "rx-560-4gb": 40, "rx-550-4gb": 35, "r9-390": 70, "r9-380": 45,
    // Added 2026-11-29: curated estimates
    "rtx-5060ti-8gb": 650, "rtx-4060ti-16gb": 450, "rtx-3060-8gb": 230, "rtx-3050-6gb": 170, "rtx-3080-12gb": 520, "rtx-2080": 210, "rtx-2060-12gb": 160, "gtx-1630": 85, "rx-6800": 380, "rx-6700": 260, "rx-6500xt": 140, "rx-6400": 110, "rx-7900gre": 560, "rx-9060xt-8gb": 600, "rx-5700": 140, "arc-a750": 190, "arc-a580": 160, "arc-a380": 110, "gtx-780": 45, "gtx-770": 35, "gtx-680": 30, "r9-290x": 55, "r9-290": 45, "hd-7970": 35
  }
};
