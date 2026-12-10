# 需圖題目必附 SVG

本檔補充 [SKILL.md](../SKILL.md)「圖解」的硬性規則；欄位格式見 [教材包格式](package-format.md)，安全規則見 [svg-safety.js](../scripts/svg-safety.js)。

## 規則

**凡題目或情境需要看圖才能無歧義作答，一律必須附 SVG 圖解，不得只用文字描述。** 缺圖即不合格，不得交付。

適用情境（不限於）：

- 電路：分壓、戴維寧／諾頓、串並聯、運算放大器、RC／RL。
- 幾何、向量、受力分析、斜面、滑輪、光學光路。
- 函數圖形、數線、座標、機率樹狀圖、流程圖、狀態圖、時序圖、資料結構圖。

## 放在哪個欄位

沿用既有欄位，不新增欄位、不改 schema：

| 位置 | 欄位 | 寫法 |
|---|---|---|
| 正文 | `sections[].blocks[]` | `{"type":"diagram","kind":"svg","svg":"…","alt":"…","caption":"…"}` |
| 四選一 | `concept.quiz.diagram` | 同上，`type` 可省略或填 `"diagram"` |
| 換你試試看 | `concept.practice.diagram` | 同上 |

- 題目圖放在該題自己的 `quiz.diagram`／`practice.diagram`，不靠正文的圖代替；題目換了數值或接法就重畫。
- 圖只畫已知條件，不洩漏答案（不標出所求值、不畫解題輔助線）。

## 題幹與解析

1. **題幹仍需完整**：文字要寫出全部已知與接法，但不得用「上方／下方／左邊那個」等空間描述取代圖，改用圖上的標號（$V_{in}$、節點 N、端子 A、B、$R_1$）。
2. **圖文一致**：題幹、選項、hint、explanations、solution 用到的每個符號都必須在圖上出現，元件值、節點名、端子、參考方向與極性（＋／−、電流箭頭）都要標。
3. **求值定義寫成式子**：寫「$V_{th} = V_A - V_B$」「$I$ 以箭頭方向為正」，不寫「以 A 對 B 為正」這類含糊句。
4. **干擾元件要講明**：題目刻意放了不影響答案的元件（例如開路端子上的串聯電阻、被短路的電阻、平行於理想電壓源的電阻），solution 與對應 explanation 必須說明它為何不影響答案。
5. **選項解析對應圖**：每個 explanation 用圖上的標號指出錯在哪（「$4\ \mathrm{V}$ 是 $R_1$ 兩端壓降」），不寫「算錯了」。

## SVG 要求

- 必須通過 `scripts/diagram-validation.js` 與 `scripts/svg-safety.js`：≤ 40960 bytes、無 script／on* 事件屬性／style／外部連結。
- 黑底白線：底色 `#0D0E12`（或透明）、主線 `#F4F4F6`、輔助 `#8C92A4`、方向藍 `#58A6FF`；4 套網站主題下都維持黑底白線，不依主題換色。
- `alt` 用文字完整描述接法（讀不到圖的人也能作答）；`caption` 寫出所求量定義。標籤不壓線。

## 逐題自查（交付前）

逐題問：**這題少了圖會不會有人看不懂？會就補圖。**

- 需要圖卻沒有 `diagram` → 不合格，補圖後重跑驗證。
- 題幹出現「上方／下方／左邊／右邊／如下圖」卻無圖，或圖上找不到題幹用到的標號 → 不合格。
- 驗證器只檢查格式與安全，不判斷「該不該有圖」；這一步必須人工逐題做。

## 正確範例：開路端子的戴維寧電壓

題目：10 V 電源串接 2 kΩ 與 3 kΩ 後接地，分壓點經 4 kΩ 連到端子 A，端子 B 接地，A、B 開路，求 $V_{th} = V_A - V_B$。答案 $6\ \mathrm{V}$。

重點：$R_3 = 4\ \mathrm{k\Omega}$ 是干擾元件，A、B 開路時無電流、無壓降，$V_A = V_N$。以下 `quiz` 已通過 `validateQuestionDiagram`（SVG 2241 bytes）；`practice` 同理把圖放進 `practice.diagram`。

```json
{
  "quiz": {
    "prompt": "如圖，10 V 電源正端經 $R_1 = 2\\ \\mathrm{k\\Omega}$ 到節點 N，N 經 $R_2 = 3\\ \\mathrm{k\\Omega}$ 接地；N 再經 $R_3 = 4\\ \\mathrm{k\\Omega}$ 連到端子 A，端子 B 接地，A、B 開路。求 $V_{th} = V_A - V_B$。",
    "options": [
      "$4\\ \\mathrm{V}$",
      "$6\\ \\mathrm{V}$",
      "$10\\ \\mathrm{V}$",
      "約 $3.33\\ \\mathrm{V}$"
    ],
    "answer": 1,
    "hint": "A、B 開路時 $R_3$ 有沒有電流？先求節點 N 對地的電壓。",
    "explanations": [
      "$4\\ \\mathrm{V}$ 是 $R_1$ 兩端壓降（$10 \\times \\frac{2}{5}$），不是節點 N 對地電壓；$V_A$ 要看 N 到接地之間，也就是 $R_2$ 兩端。",
      "正確。A、B 開路使 $R_3$ 無電流、壓降為 0，所以 $V_A = V_N = 10 \\times \\frac{3}{2+3} = 6\\ \\mathrm{V}$；B 接地 $V_B = 0$，$V_{th} = 6\\ \\mathrm{V}$。",
      "$10\\ \\mathrm{V}$ 等於把電源電壓直接當成 $V_A$，忽略了 $R_1$ 上 $4\\ \\mathrm{V}$ 的壓降。",
      "約 $3.33\\ \\mathrm{V}$ 是把 $R_3$ 當成與 $R_2$ 串聯分壓（$10 \\times \\frac{3}{9}$）；但 A、B 開路，$R_3$ 不在任何閉合迴路中，沒有電流就不分壓。"
    ],
    "solution": "① 定義：$V_{th} = V_A - V_B$，B 接地故 $V_B = 0$。\n② A、B 開路，$R_3$ 電流為 0，$V_{R_3} = 0$，所以 $V_A = V_N$；$R_3$ 是干擾元件，不影響答案。\n③ 電流只流經 $R_1$、$R_2$ 串聯迴路：$V_N = 10 \\times \\frac{3}{2+3} = 6\\ \\mathrm{V}$。\n④ $V_{th} = 6 - 0 = 6\\ \\mathrm{V}$。\n⑤ 檢查：$R_1$ 壓降 $4\\ \\mathrm{V}$，$4 + 6 = 10\\ \\mathrm{V}$ 與電源相符。",
    "examShortcut": "開路端子的串聯電阻不分壓：$V_{th} = V_N = 10 \\times \\frac{3}{5} = 6\\ \\mathrm{V}$",
    "diagram": {
      "kind": "svg",
      "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 440 250\" role=\"img\" aria-label=\"分壓電路經4千歐姆連到端子A，端子B接地\"><rect x=\"0\" y=\"0\" width=\"440\" height=\"250\" fill=\"#0D0E12\"/><g stroke=\"#F4F4F6\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><line x1=\"60\" y1=\"108\" x2=\"60\" y2=\"50\"/><line x1=\"60\" y1=\"50\" x2=\"100\" y2=\"50\"/><polyline points=\"100,50 105.8,42 117.5,58 129.2,42 140.8,58 152.5,42 164.2,58 170,50\"/><line x1=\"170\" y1=\"50\" x2=\"250\" y2=\"50\"/><line x1=\"220\" y1=\"50\" x2=\"220\" y2=\"90\"/><polyline points=\"220,90 212,95.8 228,107.5 212,119.2 228,130.8 212,142.5 228,154.2 220,160\"/><line x1=\"220\" y1=\"160\" x2=\"220\" y2=\"200\"/><polyline points=\"250,50 255.8,42 267.5,58 279.2,42 290.8,58 302.5,42 314.2,58 320,50\"/><line x1=\"320\" y1=\"50\" x2=\"364\" y2=\"50\"/><line x1=\"60\" y1=\"152\" x2=\"60\" y2=\"200\"/><line x1=\"60\" y1=\"200\" x2=\"364\" y2=\"200\"/><circle cx=\"60\" cy=\"130\" r=\"22\"/><circle cx=\"370\" cy=\"50\" r=\"6\"/><circle cx=\"370\" cy=\"200\" r=\"6\"/><line x1=\"140\" y1=\"200\" x2=\"140\" y2=\"214\"/><line x1=\"126\" y1=\"214\" x2=\"154\" y2=\"214\"/><line x1=\"131\" y1=\"220\" x2=\"149\" y2=\"220\"/><line x1=\"136\" y1=\"226\" x2=\"144\" y2=\"226\"/></g><circle cx=\"220\" cy=\"50\" r=\"4\" fill=\"#F4F4F6\"/><line x1=\"370\" y1=\"64\" x2=\"370\" y2=\"186\" stroke=\"#8C92A4\" stroke-width=\"1.5\" stroke-dasharray=\"5 5\"/><text x=\"66\" y=\"124\" fill=\"#F4F4F6\" font-size=\"16\">+</text><text x=\"66\" y=\"147\" fill=\"#F4F4F6\" font-size=\"16\">−</text><text x=\"32\" y=\"135\" fill=\"#F4F4F6\" font-size=\"14\" text-anchor=\"end\">10 V</text><text x=\"135\" y=\"32\" fill=\"#F4F4F6\" font-size=\"14\" text-anchor=\"middle\">R₁ = 2 kΩ</text><text x=\"236\" y=\"130\" fill=\"#F4F4F6\" font-size=\"14\">R₂ = 3 kΩ</text><text x=\"285\" y=\"32\" fill=\"#F4F4F6\" font-size=\"14\" text-anchor=\"middle\">R₃ = 4 kΩ</text><text x=\"220\" y=\"32\" fill=\"#F4F4F6\" font-size=\"14\" text-anchor=\"middle\">N</text><text x=\"384\" y=\"55\" fill=\"#F4F4F6\" font-size=\"14\">A</text><text x=\"384\" y=\"205\" fill=\"#F4F4F6\" font-size=\"14\">B</text><text x=\"392\" y=\"130\" fill=\"#8C92A4\" font-size=\"12\" text-anchor=\"middle\">開路</text><text x=\"392\" y=\"146\" fill=\"#8C92A4\" font-size=\"12\" text-anchor=\"middle\">I = 0</text><text x=\"140\" y=\"244\" fill=\"#8C92A4\" font-size=\"12\" text-anchor=\"middle\">接地（0 V）</text></svg>",
      "alt": "10 V 電源正端經 R1 = 2 kΩ 到節點 N，N 經 R2 = 3 kΩ 接地；N 再經 R3 = 4 kΩ 到端子 A，端子 B 接地，A、B 之間開路。",
      "caption": "自編示意。求 Vth = V_A − V_B；A、B 開路，R₃ 無電流。"
    }
  }
}
```

錯誤寫法對照：

- ✗「如上圖，求 A 對 B 的電壓（以 A 為正）。」：沒附圖、空間描述、定義含糊。
- ✓「如圖，……端子 B 接地，A、B 開路。求 $V_{th} = V_A - V_B$。」：附 `quiz.diagram`、用標號、定義成式子。
