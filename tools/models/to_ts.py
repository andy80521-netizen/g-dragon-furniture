"""把 out/*.json 轉成遊戲載入的 TypeScript 檔"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1] if len(sys.argv) > 1 else f'{here}/out'
for s in ('male', 'female'):
    t = open(f'{src}/{s}.json').read()
    open(f'{here}/../../client/src/game/staffModels/{s}.ts', 'w').write(f'// 由 tools/models 產生，不要手改。人體取自 MakeHuman（CC0）。\nimport type {{ StaffModelData }} from "../uniform";\n\nconst data: StaffModelData = {t} as StaffModelData;\nexport default data;\n')
