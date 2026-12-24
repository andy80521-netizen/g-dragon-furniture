# 店員模型產生程式

`client/src/game/staffModels/male.ts`、`female.ts` 由這裡的程式產生，不要手改。遊戲執行時不需要這個資料夾。

- 人體：MakeHuman 的 base mesh 與變形目標，授權 CC0（https://github.com/makehumancommunity/makehuman ）。臉是一般化的長相，沒有參考任何真人。
- 衣服：`garment.py` 裁紙樣，`drape.py`＋`xpbd.c` 模擬垂墜。
- 鞋子、頭髮、口袋、識別證：`parts.py`、`build.py`。
- 貼圖：`bake.py`＋`rast.c` 畫布紋、車線、雛菊、五官並烘焙法線與陰影。
- 輸出：`export.py` 壓縮網格、骨頭權重與 WebP 貼圖，含近、遠兩種細緻度。

## 重新產生

需要 Python 3.13、gcc，以及 `pip install bpy numpy scipy pillow`。

    git clone --depth 1 https://github.com/makehumancommunity/makehuman.git /tmp/mh/makehuman
    cd tools/models && mkdir -p out
    gcc -O3 -march=native -ffast-math -shared -fPIC xpbd.c -o xpbd.so -lm
    gcc -O3 -march=native -ffast-math -shared -fPIC rast.c -o rast.so -lm
    for s in male female; do python3 drape.py $s shirt,tee,pants && python3 bake.py $s && python3 export.py $s; done
    python3 to_ts.py

常改的地方：臉型 `body.py` 的 `FACE`、版型 `garment.py` 的 `SP`／`PP`、顏色與圖案 `bake.py` 的 `paint`。
