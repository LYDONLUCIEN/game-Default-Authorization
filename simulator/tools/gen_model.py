# 从 data/model.json、balance.json、difficulty.json 生成《数值模型_变量与公式清单.md》。在 simulator/ 下运行：python3 tools/gen_model.py
import json,os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); j=lambda f:json.load(open(os.path.join(R,f),encoding='utf-8'))
m=j('data/model.json'); b=j('data/balance.json'); d=j('data/difficulty.json')
def get(o,k):
    for p in k.split('.'):
        if not isinstance(o,dict) or p not in o: return None
        o=o[p]
    return o
fmt=lambda v:json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else ('%g'%v if isinstance(v,(int,float)) else str(v))
def val(k):
    a,c=d['singularity'].get(k),d['steps'].get(k); base=get(b,k)
    if a is None and c is None: return fmt(base) if base is not None else '?'
    a=base if a is None else a; c=base if c is None else c
    return fmt(a) if a==c else f'{fmt(a)}（奇点将至）/ {fmt(c)}（步步为营）'
TAG={'@power':'【只在电力有限的世界：步步为营】','@rival':'【只在对手会调整的世界：步步为营】'}
def line(f):
    for t,n in TAG.items():
        if f.startswith(t): f=n+f[len(t):]
    return re.sub(r'\{([A-Za-z0-9_.]+)\}',lambda x:f'**{val(x.group(1))}**',f)
o=['# 《默认授权》数值模型：变量、公式、可调参数','','> 本文件由 `simulator/tools/gen_model.py` 生成，内容和推演工具的“数值模型”页相同。公式的文字在 `simulator/data/model.json`，参数的值在 `simulator/data/balance.json`，两个世界不同的参数在 `simulator/data/difficulty.json`。要改请改这三个文件后重新生成。',
 '> 公式里加粗的数字是参数的当前值。两个世界不同时两个值都列出。所有数值都是参数搜索和手工调整后的当前值，不是定稿。',
 '> “蜜月期、反应期、摊牌期”是内部描述节奏的说法，游戏界面上不出现。','> 文中用到的词（代劳、陪练、专业能力、警觉、关停进度、隐患等）的解释见《GDD.md》第 2 节。本文是给调数值的人查的，写法比较紧凑。','',f'共 {len(m["cats"])} 组，{sum(len(c["formulas"]) for c in m["cats"])} 条公式，{sum(len(c["params"]) for c in m["cats"])} 个有说明的参数。','']
for n,c in enumerate(m['cats'],1):
    o+=[f'## {n}. {c["title"]}','',line(c['intro']),'']
    if c.get('vars'): o+=['| 变量 | 含义 | 怎么变 |','|---|---|---|']+[f'| {v[0]} | {v[1]} | {v[2] if len(v)>2 else ""} |' for v in c['vars']]+['']
    o+=['**公式**','']+[f'- {line(f)}' for f in c['formulas']]+['']
    if c.get('params'): o+=['| 参数 | 当前值 | 含义 |','|---|---|---|']+[f'| `{p[0]}` | {val(p[0])} | {p[1]} |' for p in c['params']]+['']
open(os.path.join(R,'../docs/数值模型_变量与公式清单.md'),'w',encoding='utf-8').write('\n'.join(o)+'\n'); print(len(o),'行；没有值的参数：',sorted(set(re.findall(r'\*\*\?\*\*','\n'.join(o)))))
