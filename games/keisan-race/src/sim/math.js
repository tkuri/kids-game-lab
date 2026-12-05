import { seededRandom } from "./rng.js";

const integer = (random, low, high) => low + Math.floor(random() * (high - low + 1));
const pick = (random, values) => values[Math.floor(random() * values.length)];

function expression(random, level, practice, table) {
  let kind = level;
  if (level === "practice") kind = { add: 1, subtract: 1, times: 3, divide: 4 }[practice] || 1;
  if (kind === 1 || kind === 2) {
    const subtract = level === "practice" ? practice === "subtract" : random() < 0.5;
    const a = integer(random, kind === 1 ? 1 : 10, kind === 1 ? 9 : 89);
    const b = integer(random, kind === 1 ? 1 : 10, kind === 1 ? (subtract ? a : 10 - a) : (subtract ? a : 99));
    return { text: `${a} ${subtract ? "−" : "+"} ${b}`, value: subtract ? a - b : a + b, operands: [a, b], operation: subtract ? "subtract" : "add" };
  }
  if (kind === 3 || kind === 4) {
    const a = level === "practice" && practice === "times" ? table : integer(random, 1, kind === 3 ? 9 : 19);
    const b = integer(random, 1, 9);
    const divide = kind === 4 && (practice === "divide" || random() < 0.5);
    return {
      text: divide ? `${a * b} ÷ ${b}` : `${a} × ${b}`,
      value: divide ? a : a * b,
      operands: divide ? [a * b, b] : [a, b],
      operation: divide ? "divide" : "times",
      neighbor: divide ? a + 1 : (a + 1) * b,
    };
  }
  if (kind === 5) {
    const a = integer(random, 2, 9);
    const b = integer(random, 2, 9);
    const c = integer(random, 1, 9);
    if (random() < 0.5) return { text: `${a} × ${b} + ${c}`, value: a * b + c, operands: [a, b, c], operation: "mixed" };
    return { text: `${a + c} − ${a * b} ÷ ${b}`, value: c, operands: [a + c, a * b, b], operation: "mixed" };
  }
  const type = integer(random, 0, 2);
  if (type === 0) {
    const a = integer(random, 1, 29);
    const b = integer(random, 1, 29);
    return { text: `${(a / 10).toFixed(1)} + ${(b / 10).toFixed(1)}`, value: (a + b) / 10, operation: "decimal", operands: [a / 10, b / 10] };
  }
  if (type === 1) {
    const denominator = pick(random, [4, 5, 6, 8]);
    const a = integer(random, 1, denominator - 2);
    const b = integer(random, 1, denominator - a - 1);
    return { text: `${a}/${denominator} + ${b}/${denominator}`, value: (a + b) / denominator, answer: `${a + b}/${denominator}`, wrong: `${a + b + 1}/${denominator}`, operation: "fraction", operands: [a, b, denominator] };
  }
  const a = integer(random, 1, 30);
  const b = integer(random, 1, 20);
  return { text: `□ + ${b} = ${a + b}`, value: a, operation: "missing", operands: [b, a + b] };
}

export function generateProblem(random = seededRandom(1), options = {}) {
  const level = options.level === "practice" ? "practice" : Math.max(1, Math.min(6, Number(options.level) || 1));
  const table = Math.max(1, Math.min(9, Number(options.table) || 7));
  const problem = expression(random, level, options.practice || "add", table);
  const answer = problem.answer || String(Number(problem.value.toFixed(2)));
  const reverse = Number(String(Math.round(problem.value)).split("").reverse().join(""));
  const candidates = [1, -1, 2, -2, 10, -10].map((delta) => Number((problem.value + delta).toFixed(2)));
  candidates.push(problem.neighbor, reverse);
  const wrong = problem.wrong || String(pick(random, candidates.filter((value) => Number.isFinite(value) && value > 0 && value !== problem.value)));
  const correctSide = random() < 0.5 ? -1 : 1;
  return {
    ...problem, level, answer, wrong, correctSide,
    text: `${problem.text}${problem.operation === "missing" ? "" : " = ?"}`,
    choices: correctSide === -1 ? [answer, wrong] : [wrong, answer],
  };
}
