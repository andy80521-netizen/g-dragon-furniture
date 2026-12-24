#!/bin/bash
# 烘焙兩個身體與十二張臉
cd "$(dirname "$0")" && mkdir -p out && rm -f out/l_*.log
echo male_body female_body male_{0..5} female_{0..5} | tr ' ' '\n' | xargs -P2 -I{} sh -c 'python3 bake.py {} > out/l_{}.log 2>&1'
if grep -l Traceback out/l_*.log; then exit 1; fi
