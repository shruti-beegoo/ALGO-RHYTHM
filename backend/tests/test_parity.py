"""Compare Python's authoritative outputs with the browser's immediate previews."""
import copy
import json
import shutil
import subprocess
from pathlib import Path
import pytest
from backend.app.engine import calculate
from backend.app.schemas import Plan

ROOT=Path(__file__).resolve().parents[2]
SCRIPT="""const esbuild=require('esbuild');
const output=esbuild.buildSync({entryPoints:['src/engine.ts'],bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','exports',output)(mod,mod.exports);
let input='';process.stdin.on('data',d=>input+=d);process.stdin.on('end',()=>{
console.log(JSON.stringify(JSON.parse(input).map(p=>({summary:mod.exports.summary(p),rows:mod.exports.allocation(p)}))));
});"""

def test_browser_python_parity(plan):
    local=ROOT/".tools/node-v22.23.2-win-x64/node.exe"
    node=shutil.which("node") or (str(local) if local.exists() else None)
    if node is None or not (ROOT/"node_modules/esbuild").exists():
        pytest.skip("Install frontend dependencies and Node.js to run cross-language parity.")
    samples=[]
    for income,rate,saved,months in [(55000,3,63000,18),(0,0,0,12),(100000,30,900000,600),(32000,2,0,1),(55000,0,180000,18),(55000,10,0,36)]:
        p=copy.deepcopy(plan);p["profile"]["income"]=income
        p["goals"][0].update(annualRate=rate,saved=saved,months=months);samples.append(p)
    result=subprocess.run([node,"-e",SCRIPT],input=json.dumps(samples),capture_output=True,text=True,cwd=ROOT,check=True,timeout=45)
    browser=json.loads(result.stdout)
    for raw,js in zip(samples,browser):
        py=calculate(Plan.model_validate(raw))
        assert py["summary"]==pytest.approx(js["summary"])
        for a,b in zip(py["allocations"],js["rows"]):
            assert a["goal"]["id"]==b["goal"]["id"]
            assert a["eta"]==b["eta"]
            for k in ("need","amount","gap"):
                assert a[k]==pytest.approx(b[k])

