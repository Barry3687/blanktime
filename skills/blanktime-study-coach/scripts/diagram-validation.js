(function (scope) {
  "use strict";
  function validateQuestionDiagram(diagram) {
    if (diagram === undefined) return;
    if (!diagram || typeof diagram !== "object" || Array.isArray(diagram) ||
        diagram.type !== undefined && diagram.type !== "diagram" ||
        typeof diagram.kind !== "string" || !diagram.kind.trim()) throw Error("題目圖解格式錯誤");
    validateDiagram(diagram);
  }
  function validateDiagram(block) {
    if (block.kind === "svg") {
      const safety = scope.BlanktimeSvgSafety || (typeof module !== "undefined" ? require("./svg-safety.js") : null);
      if (!safety) throw Error("SVG 安全規則尚未載入");
      safety.validateBlock(block);
      return;
    }
    if (block.kind === "bode" && Number.isFinite(block.cutoff) && block.cutoff > 0 && Number.isFinite(block.gain) && block.gain > 0 && ["Hz", "rad/s"].includes(block.unit)) return;
    if (block.kind === "vector" && [block.vector, block.onto].every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) && block.onto.some(x => x !== 0)) return;
    if (block.kind === "xy" && typeof block.xLabel === "string" && block.xLabel.trim() && typeof block.yLabel === "string" && block.yLabel.trim() &&
        Array.isArray(block.points) && block.points.length >= 2 && block.points.every((p, i) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && (i === 0 || p[0] > block.points[i - 1][0]))) return;
    throw Error("圖表資料或座標單位不完整");
  }
  const api = { validateDiagram, validateQuestionDiagram };
  if (typeof module !== "undefined") module.exports = api;
  else scope.BlanktimeDiagramValidation = api;
})(typeof window === "undefined" ? globalThis : window);
