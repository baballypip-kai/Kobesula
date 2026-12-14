"""
從教育部《重編國語辭典修訂本》資料產生 data/zhuyin.json（注音字典）。
平常不需要執行；只有想調整「常用破音字的預設讀音」時才需要重建。

用法：
  1. 下載資料：npm pack moedict-data（或從 g0v/moedict-data 取得 dict-revised.json）
  2. python3 tools/build_dict.py path/to/dict-revised.json data/zhuyin.json

輸出格式：{"c": {字: "讀音1|讀音2..."}, "p": {詞: "注音 注音 ..."}}
  c 的第一個讀音是預設讀音；p 只收錄「預設讀音不對」或「需要保護不被誤判」的詞。
"""
import json
import re
import sys

# 常用破音字的預設讀音（辭典的第一個讀音不一定是最常用的）
DEFAULTS = {
    '的': '˙ㄉㄜ', '了': '˙ㄌㄜ', '著': '˙ㄓㄜ', '得': '˙ㄉㄜ', '地': 'ㄉㄧˋ',
    '還': 'ㄏㄞˊ', '沒': 'ㄇㄟˊ', '給': 'ㄍㄟˇ', '都': 'ㄉㄡ', '為': 'ㄨㄟˋ',
    '呢': '˙ㄋㄜ', '吧': '˙ㄅㄚ', '嗎': '˙ㄇㄚ', '啊': '˙ㄚ', '們': '˙ㄇㄣ',
    '玩': 'ㄨㄢˊ', '淺': 'ㄑㄧㄢˇ', '姊': 'ㄐㄧㄝˇ', '更': 'ㄍㄥˋ', '嚇': 'ㄒㄧㄚˋ',
    '哪': 'ㄋㄚˇ', '場': 'ㄔㄤˇ', '喔': 'ㄛ', '哦': 'ㄛˊ', '呀': '˙ㄧㄚ',
    '啦': '˙ㄌㄚ', '么': 'ㄧㄠ', '鹽': 'ㄧㄢˊ', '頁': 'ㄧㄝˋ',
}

# 修正或補充的詞語讀音（辭典有多種讀法時選常用的那一個）
PHRASE_FIX = {
    '褲子': 'ㄎㄨˋ ˙ㄗ',
    '魁梧': 'ㄎㄨㄟˊ ㄨˊ',
    '看看': 'ㄎㄢˋ ˙ㄎㄢ',
    '好處': 'ㄏㄠˇ ㄔㄨˋ',
    '羊圈': 'ㄧㄤˊ ㄐㄩㄢˋ',
    '豬圈': 'ㄓㄨ ㄐㄩㄢˋ',
    '變得': 'ㄅㄧㄢˋ ˙ㄉㄜ',
    '兒子': 'ㄦˊ ˙ㄗ',
    '因為': 'ㄧㄣ ㄨㄟˋ',
    '以為': 'ㄧˇ ㄨㄟˊ',
    '成為': 'ㄔㄥˊ ㄨㄟˊ',
    '認為': 'ㄖㄣˋ ㄨㄟˊ',
    '作為': 'ㄗㄨㄛˋ ㄨㄟˊ',
    '行為': 'ㄒㄧㄥˊ ㄨㄟˊ',
    '不是': 'ㄅㄨˋ ㄕˋ',
    '去年': 'ㄑㄩˋ ㄋㄧㄢˊ',
    '姊姊': 'ㄐㄧㄝˇ ˙ㄐㄧㄝ',
    '長得': 'ㄓㄤˇ ˙ㄉㄜ',
    '看起來': 'ㄎㄢˋ ㄑㄧˇ ㄌㄞˊ',
    '公車': 'ㄍㄨㄥ ㄔㄜ',
    '鼻子': 'ㄅㄧˊ ˙ㄗ',
    '那個': 'ㄋㄚˋ ˙ㄍㄜ',
    '玩具': 'ㄨㄢˊ ㄐㄩˋ',
}

# 容易跨詞誤判、不收錄的詞
BLACKLIST = {'的是', '了的', '的話了', '還沒', '天都', '西都', '都會', '把玩', '的知', '都大', '一頁', '上都', '子都'}

MAX_PHRASE = 8


def clean(b):
    if not b:
        return None
    b = b.replace('　', ' ')
    parts = [p.strip() for p in re.split(r'（[^）]*）', b) if p.strip()]
    return parts[0] if parts else None


def main(src, out):
    d = json.load(open(src, encoding='utf-8'))
    chars, phrases = {}, {}
    variants = {}  # 異體字 → 標準字（例如 唇 → 脣），異體字沒有標注音
    for e in d:
        t = e['title']
        if len(t) == 1 and '{' not in t and e['heteronyms'] and not e['heteronyms'][0].get('bopomofo'):
            for x in e['heteronyms'][0].get('definitions', []):
                m = re.match(r'^「(.)」的異體字', x.get('def', ''))
                if m:
                    variants[t] = m.group(1)
                    break
    for e in d:
        t = e['title']
        if '{' in t:
            continue
        hs = [h for h in (clean(x.get('bopomofo')) for x in e['heteronyms']) if h]
        if not hs:
            continue
        if len(t) == 1:
            r = []
            for h in hs:
                if ' ' not in h and h not in r:
                    r.append(h)
            if r:
                chars[t] = r
        elif 2 <= len(t) <= MAX_PHRASE:
            syl = hs[0].split()
            if len(syl) == len(t):
                phrases[t] = syl

    # 異體字預設讀音跟標準字一樣，例如「唇」唸ㄔㄨㄣˊ而不是ㄓㄣ
    changed = []
    for v, std in variants.items():
        if std in chars:
            old = chars.get(v, [])
            new = chars[std] + [x for x in old if x not in chars[std]]
            if old[:1] != new[:1]:
                changed.append(f'{v}:{old[:1]}→{new[0]}')
            chars[v] = new
    print(f'異體字修正 {len(changed)} 個，例如：', ' '.join(changed[:15]))
    # 詞語裡的標準字換成異體字也要能比對（例如 脣亡齒寒 → 唇亡齒寒）
    std2var = {}
    for v, std in variants.items():
        std2var.setdefault(std, []).append(v)
    for t, syl in list(phrases.items()):
        for i, c in enumerate(t):
            for v in std2var.get(c, []):
                vt = t[:i] + v + t[i + 1:]
                phrases.setdefault(vt, syl)

    for ch, r in DEFAULTS.items():
        if ch in chars:
            chars[ch] = [r] + [x for x in chars[ch] if x != r]
        else:
            chars[ch] = [r]
    for t, z in PHRASE_FIX.items():
        phrases[t] = z.split()
    for t in BLACKLIST:
        phrases.pop(t, None)

    default = lambda c: chars[c][0] if c in chars else ''

    keep = {t: s for t, s in phrases.items()
            if t in PHRASE_FIX or any(default(c) != x for c, x in zip(t, s))}

    def annotate(text):
        res, i, n = [], 0, len(text)
        while i < n:
            for L in range(min(MAX_PHRASE, n - i), 1, -1):
                s = text[i:i + L]
                if s in keep:
                    res += keep[s]
                    i += L
                    break
            else:
                res.append(default(text[i]))
                i += 1
        return res

    # 收錄會被短詞誤判的長詞（例如「刮目相看」不能被「相看」帶錯）
    while True:
        added = 0
        for t, s in phrases.items():
            if t not in keep and annotate(t) != s:
                keep[t] = s
                added += 1
        if not added:
            break

    data = {'c': {c: '|'.join(r) for c, r in chars.items()},
            'p': {t: ' '.join(s) for t, s in keep.items()}}
    json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'字：{len(chars)}　詞：{len(keep)} / {len(phrases)}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
