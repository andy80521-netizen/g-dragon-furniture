"""把 out/*.json 轉成遊戲載入的 TypeScript 檔"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1] if len(sys.argv) > 1 else f'{here}/out'
for s in ('male', 'female'):
    b, h = (open(f'{src}/{s}_{k}.json').read() for k in ('body', 'head'))
    open(f'{here}/../../client/src/game/staffModels/{s}.ts', 'w').write(f'// 由 tools/models 產生，不要手改。人體取自 MakeHuman（CC0）。\nimport type {{ StaffModelSet }} from "../uniform";\n\nconst data = {{\n  body: {b},\n  head: {h},\n}} as StaffModelSet;\nexport default data;\n')
