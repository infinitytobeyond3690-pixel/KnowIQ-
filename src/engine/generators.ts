import {
  AgeModeId,
  CognitiveAreaId,
  MatrixCell,
  QuestionItem,
  ScenarioCategory,
} from '../types/knowiq';
import { levelDefaultRating } from './eloEngine';
import { SeededRng } from './seededRng';

const EXPLORER_PLUS: AgeModeId[] = ['explorer', 'teen', 'adult', 'classic', 'comfort'];

export function generateNumberSeries(
  seed: number,
  level: number,
  scenario?: ScenarioCategory
): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  let seq: number[] = [];
  let answer = 0;
  let ruleText = '';

  if (lvl === 1) {
    const start = rng.nextIntRange(2, 12);
    const step = rng.nextIntRange(2, 6);
    seq = [0, 1, 2, 3].map((i) => start + i * step);
    answer = start + 4 * step;
    ruleText = `Each number adds ${step} (${seq[0]} + ${step} = ${seq[1]}, …). ${seq[3]} + ${step} = ${answer}.`;
  } else if (lvl === 2) {
    const start = rng.nextIntRange(2, 5);
    const ratio = rng.nextIntRange(2, 3);
    seq = [0, 1, 2, 3].map((i) => start * Math.pow(ratio, i));
    answer = seq[3] * ratio;
    ruleText = `Each number is multiplied by ${ratio}. ${seq[3]} × ${ratio} = ${answer}.`;
  } else if (lvl === 3) {
    const start = rng.nextIntRange(2, 10);
    const baseStep = rng.nextIntRange(2, 4);
    seq = [start];
    let step = baseStep;
    for (let i = 0; i < 3; i++) {
      seq.push(seq[seq.length - 1] + step);
      step += 2;
    }
    answer = seq[seq.length - 1] + step;
    ruleText = `The gap grows by +2 each step (+${baseStep}, +${baseStep + 2}, +${baseStep + 4}, +${step}). ${seq[seq.length - 1]} + ${step} = ${answer}.`;
  } else if (lvl === 4) {
    const start = rng.nextIntRange(10, 20);
    const up = rng.nextIntRange(4, 8);
    const down = rng.nextIntRange(1, 3);
    seq = [start, start + up, start + up - down, start + 2 * up - down, start + 2 * up - 2 * down];
    answer = seq[seq.length - 1] + up;
    ruleText = `Steps alternate +${up} and -${down}. After -${down} comes +${up}: ${seq[seq.length - 1]} + ${up} = ${answer}.`;
  } else {
    const a = rng.nextIntRange(2, 5);
    const b = rng.nextIntRange(3, 7);
    seq = [a, b];
    for (let i = 0; i < 3; i++) {
      seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
    }
    answer = seq[seq.length - 1] + seq[seq.length - 2];
    ruleText = `Add the previous two numbers (${seq[seq.length - 2]} + ${seq[seq.length - 1]} = ${answer}).`;
  }

  const distractors: number[] = [];
  for (const c of [answer + 2, answer - 2, answer + 4, answer - 3, answer + 1, answer + 6, answer + 8]) {
    if (c !== answer && c > 0 && !distractors.includes(c)) distractors.push(c);
    if (distractors.length === 4) break;
  }
  const optionsInt = [...distractors, answer].sort((x, y) => x - y);
  const correctIndex = optionsInt.indexOf(answer);

  let stem = `What number completes this sequence? ${seq.join(' , ')} , ?`;
  if (scenario === 'planning') {
    stem = `A study planner logs daily minutes as ${seq.join(', ')}, ?. What comes next?`;
  } else if (scenario === 'travel') {
    stem = `Highway mileposts appear at ${seq.join(', ')}, ?. Which milepost is next?`;
  } else if (scenario === 'everyday') {
    stem = `Numbered boxes on a shelf read ${seq.join(', ')}, ?. What belongs in the next spot?`;
  }

  return {
    id: `gen_num_${lvl}_${seed}`,
    area: 'quantitative',
    scenarioCategory: scenario,
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'MULTIPLE_CHOICE',
    stem,
    options: optionsInt.map(String),
    correctIndex,
    explanationSteps: ['Look at the change from one number to the next.', ruleText],
    hints: [
      'Compare the difference or multiplier between the first two numbers.',
      'Check if the gap stays the same or grows steadily.',
    ],
    generatorName: 'number_series',
    generatorSeed: seed,
    variantGroup: `vg_num_series_l${lvl}`,
    choiceReason: `Builds quantitative pattern tracking at Level ${lvl}`,
  };
}

export function generateMatrix(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const shapes = rng.shuffled(['circle', 'square', 'triangle', 'diamond'] as const).slice(0, 3);
  const fills = rng.shuffled(['solid', 'striped', 'outline'] as const);

  const cells: (MatrixCell | null)[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (r === 2 && c === 2) {
        cells.push(null);
      } else {
        cells.push({
          shape: shapes[(r + c) % 3],
          count: lvl >= 3 ? (c % 3) + 1 : 1,
          fill: fills[r],
          colorIndex: r,
          rotationDeg: lvl >= 4 ? ((r + c) * 45) % 180 : 0,
        });
      }
    }
  }

  const answerCell: MatrixCell = {
    shape: shapes[(2 + 2) % 3],
    count: lvl >= 3 ? 3 : 1,
    fill: fills[2],
    colorIndex: 2,
    rotationDeg: lvl >= 4 ? (4 * 45) % 180 : 0,
  };

  const d1: MatrixCell = { ...answerCell, shape: shapes[0] };
  const d2: MatrixCell = { ...answerCell, fill: fills[0], colorIndex: 0 };
  const d3: MatrixCell = lvl >= 3 ? { ...answerCell, count: 2 } : { ...answerCell, shape: shapes[2] };
  const d4: MatrixCell = { ...answerCell, fill: fills[1], colorIndex: 1, shape: shapes[0] };

  const rawOptions = [answerCell, d1, d2, d3, d4];
  const order = rng.shuffled([0, 1, 2, 3, 4]);
  const shuffledCells = order.map((idx) => rawOptions[idx]);
  const correctIndex = order.indexOf(0);

  return {
    id: `gen_mat_${lvl}_${seed}`,
    area: 'fluid',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'PATTERN_MATRIX',
    stem: 'Which tile completes the 3×3 pattern?',
    options: shuffledCells.map((c) => `${c.count}× ${c.fill} ${c.shape}`),
    correctIndex,
    explanationSteps: [
      `Each row keeps the same fill pattern (${answerCell.fill}).`,
      'Shapes shift across columns, and counts match column position.',
    ],
    hints: [
      'Look across the bottom row to spot which fill pattern belongs there.',
      'Notice how the three shapes rotate through every row and column.',
    ],
    generatorName: 'matrix_3x3',
    generatorSeed: seed,
    variantGroup: `vg_matrix_l${lvl}`,
    visualPayload: { kind: 'MatrixGrid', cells },
    optionVisualCells: shuffledCells,
    choiceReason: `Strengthens visual rule induction at Level ${lvl}`,
  };
}

function rotatePoints(pts: [number, number][], angle: number): [number, number][] {
  const rotated = pts.map(([x, y]): [number, number] => {
    if (angle === 90) return [y, -x];
    if (angle === 180) return [-x, -y];
    if (angle === 270) return [-y, x];
    return [x, y];
  });
  const minX = Math.min(...rotated.map((p) => p[0]));
  const minY = Math.min(...rotated.map((p) => p[1]));
  return rotated
    .map(([x, y]): [number, number] => [x - minX, y - minY])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function mirrorPoints(pts: [number, number][]): [number, number][] {
  const maxX = Math.max(...pts.map((p) => p[0]));
  return pts
    .map(([x, y]): [number, number] => [maxX - x, y])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export function generateRotation(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const baseShapes: [number, number][][] = [
    [[0, 0], [0, 1], [0, 2], [1, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[0, 0], [0, 1], [1, 1], [1, 2], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [1, 2], [2, 0]],
  ];
  const base = rng.pick(baseShapes);
  const deg = rng.pick([90, 180, 270]);

  const targetRotated = rotatePoints(base, deg);
  const mirrored1 = mirrorPoints(targetRotated);
  const mirrored2 = rotatePoints(mirrorPoints(base), (deg + 90) % 360);
  const wrongAngle = rotatePoints(base, (deg + 90) % 360);
  const missingBlock: [number, number][] = [...targetRotated.slice(0, -1), [2, 2]];

  const candidates = [targetRotated, mirrored1, mirrored2, wrongAngle, missingBlock];
  const order = rng.shuffled([0, 1, 2, 3, 4]);
  const orderedShapes = order.map((idx) => candidates[idx]);
  const correctIndex = order.indexOf(0);

  return {
    id: `gen_rot_${lvl}_${seed}`,
    area: 'visual_spatial',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'ROTATION_CHOICE',
    stem: `Which tile shows the exact shape rotated ${deg}° clockwise (not flipped)?`,
    options: ['Tile A', 'Tile B', 'Tile C', 'Tile D', 'Tile E'],
    correctIndex,
    explanationSteps: [
      `Rotating ${deg}° clockwise turns every corner without mirroring it.`,
      `Check which way the short arm points after turning ${deg}°.`,
    ],
    hints: [
      `Pick one corner block and follow where it moves after a ${deg}° clockwise turn.`,
      'Eliminate any shape that looks flipped like a mirror image.',
    ],
    generatorName: 'polyomino_rotation',
    generatorSeed: seed,
    variantGroup: `vg_rotation_l${lvl}`,
    visualPayload: {
      kind: 'PolyominoRotation',
      targetShape: base,
      rotatedDegree: deg,
      optionShapes: orderedShapes,
    },
    choiceReason: 'Practises mental rotation without mirror confusion',
  };
}

export function generateMemoryGrid(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const gridSize = lvl <= 2 ? 3 : 4;
  const count = lvl === 1 ? 3 : lvl === 2 ? 4 : lvl === 3 ? 5 : lvl === 4 ? 6 : 7;
  const allIndices = Array.from({ length: gridSize * gridSize }, (_, i) => i);
  const chosen = rng.shuffled(allIndices).slice(0, count).sort((a, b) => a - b);
  const flashMillis = Math.max(1500, 2500 - lvl * 200);

  return {
    id: `gen_mem_${lvl}_${seed}`,
    area: 'short_term',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'MEMORY_GRID',
    stem: `Watch the ${count} highlighted tiles, then tap the exact same squares.`,
    options: [],
    correctIndex: 0,
    openAnswer: chosen.join(','),
    explanationSteps: [
      `${count} tiles lit up at positions ${chosen.map((i) => i + 1).join(', ')}.`,
      'Grouping squares into a quick shape makes grids easier to remember.',
    ],
    hints: [
      'Try connecting the highlighted squares into a letter or corner pattern.',
      'Look at which rows had the most lit tiles.',
    ],
    generatorName: 'memory_grid',
    generatorSeed: seed,
    variantGroup: `vg_memory_grid_l${lvl}`,
    visualPayload: { kind: 'MemoryGrid', gridSize, highlightedCells: chosen, flashMillis },
    choiceReason: 'Trains short-term spatial recall',
  };
}

export function generateWorkingMemoryOrder(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const count = Math.max(3, Math.min(6, lvl + 2));
  const pool = ['2', '4', '7', '9', '3', '6', '8', '5'];
  const seq = rng.shuffled(pool).slice(0, count);
  const reverse = lvl >= 2;
  const expected = reverse ? [...seq].reverse() : [...seq].sort();
  const stem = reverse
    ? `Tap these items in REVERSE order (backwards from the end): ${seq.join(' · ')}`
    : `Tap these numbers from SMALLEST to LARGEST: ${seq.join(' · ')}`;

  return {
    id: `gen_wm_${lvl}_${seed}`,
    area: 'working_memory',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'ORDER_SEQUENCE',
    stem,
    options: [],
    correctIndex: 0,
    openAnswer: expected.join(','),
    explanationSteps: [
      `Original sequence: ${seq.join(' → ')}.`,
      reverse
        ? `Reading backwards gives: ${expected.join(' → ')}.`
        : `Smallest to largest gives: ${expected.join(' → ')}.`,
    ],
    hints: [
      reverse ? `Start with the very last item (${seq[seq.length - 1]}) and work left.` : 'Find the smallest number first.',
      'Say the next item quietly before tapping.',
    ],
    generatorName: 'working_memory_order',
    generatorSeed: seed,
    variantGroup: `vg_wm_order_l${lvl}`,
    visualPayload: {
      kind: 'Sequence',
      itemsToOrder: rng.shuffled(seq),
      expectedOrder: expected,
      reverseInstruction: reverse,
    },
    choiceReason: 'Challenges holding and updating a sequence in working memory',
  };
}

export function generateSymbolSearch(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const symbols = ['★', '✦', '◆', '▲', '●', '❖', '⬢', '✸'];
  const target = rng.pick(symbols);
  const decoys = symbols.filter((s) => s !== target);
  const gridSize = 12;
  const targetCount = rng.nextIntRange(3, 4);
  const targetIndices = rng
    .shuffled(Array.from({ length: gridSize }, (_, i) => i))
    .slice(0, targetCount)
    .sort((a, b) => a - b);
  const gridSymbols = Array.from({ length: gridSize }, (_, idx) =>
    targetIndices.includes(idx) ? target : rng.pick(decoys)
  );

  return {
    id: `gen_spd_${lvl}_${seed}`,
    area: 'processing_speed',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'SYMBOL_SEARCH',
    stem: `Tap every ${target} symbol in the grid. Focus on accuracy first!`,
    options: [],
    correctIndex: 0,
    openAnswer: targetIndices.join(','),
    explanationSteps: [
      `There are ${targetCount} matching ${target} symbols in the grid.`,
      'Scanning row by row left-to-right keeps accuracy high without rushing.',
    ],
    hints: [
      'Scan one row at a time from left to right.',
      `There are ${targetCount} targets to find.`,
    ],
    generatorName: 'symbol_search',
    generatorSeed: seed,
    variantGroup: `vg_symbol_search_l${lvl}`,
    visualPayload: {
      kind: 'SymbolSearch',
      targetSymbol: target,
      gridSymbols,
      targetIndices,
    },
    choiceReason: 'Practises steady visual scanning',
  };
}

export function generateLongTermPairs(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  const bank: [string, string][] = [
    ['Sun', 'Solar'],
    ['River', 'Delta'],
    ['Compass', 'North'],
    ['Clock', 'Minute'],
    ['Key', 'Lock'],
    ['Leaf', 'Tree'],
    ['Seed', 'Sprout'],
    ['Lens', 'Focus'],
  ];
  const chosen = rng.shuffled(bank).slice(0, 3);
  const leftItems = chosen.map((p) => p[0]);
  const rightItems = rng.shuffled(chosen.map((p) => p[1]));
  const correctPairs: Record<number, number> = {};
  chosen.forEach((pair, idx) => {
    correctPairs[idx] = rightItems.indexOf(pair[1]);
  });

  return {
    id: `gen_ltm_${lvl}_${seed}`,
    area: 'long_term',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'PAIRS_MATCH',
    stem: 'Match each word on the left to its connected partner on the right.',
    options: [],
    correctIndex: 0,
    openAnswer: Object.entries(correctPairs)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([k, v]) => `${k}:${v}`)
      .join(','),
    explanationSteps: chosen.map(([a, b]) => `${a} connects naturally with ${b}.`),
    hints: [
      'Picture a mental image linking the two words together.',
      'Start with the clearest everyday link first.',
    ],
    generatorName: 'pairs_match',
    generatorSeed: seed,
    variantGroup: `vg_pairs_l${lvl}`,
    visualPayload: { kind: 'Pairs', leftItems, rightItems, correctPairs },
    choiceReason: 'Strengthens associative recall across pairs',
  };
}

export function generateArithmeticChallenge(seed: number, level: number): QuestionItem {
  const rng = new SeededRng(seed);
  const lvl = Math.max(1, Math.min(5, level));
  let stem = '';
  let answer = 0;
  let ruleText = '';
  let hint1 = '';

  if (lvl === 1) {
    const a = rng.nextIntRange(12, 36);
    const b = rng.nextIntRange(8, 25);
    const c = rng.nextIntRange(3, 12);
    answer = a + b - c;
    stem = `Quick Arithmetic: Compute ${a} + ${b} − ${c} = ?`;
    ruleText = `${a} + ${b} = ${a + b}, then ${a + b} − ${c} = ${answer}.`;
    hint1 = `Add ${a} + ${b} first, then subtract ${c}.`;
  } else if (lvl === 2) {
    const packs = rng.nextIntRange(4, 9);
    const perPack = rng.nextIntRange(6, 12);
    const bonus = rng.nextIntRange(3, 14);
    answer = packs * perPack + bonus;
    stem = `Study Kits: ${packs} boxes hold ${perPack} pens each, plus ${bonus} spare pens. Total pens?`;
    ruleText = `(${packs} × ${perPack}) + ${bonus} = ${packs * perPack} + ${bonus} = ${answer}.`;
    hint1 = `Multiply boxes × pens per box first, then add the extra ${bonus}.`;
  } else if (lvl === 3) {
    const price = rng.nextIntRange(4, 15) * 10;
    const pct = rng.pick([10, 20, 25, 50]);
    const save = Math.round((price * pct) / 100);
    answer = price - save;
    stem = `Smart Budget: An item costs ${price} coins with a ${pct}% discount. Final price?`;
    ruleText = `${pct}% of ${price} is ${save}; ${price} − ${save} = ${answer}.`;
    hint1 = `Find ${pct}% of ${price} first, then subtract it from ${price}.`;
  } else if (lvl === 4) {
    const x = rng.nextIntRange(5, 16);
    const m = rng.nextIntRange(3, 6);
    const k = rng.nextIntRange(4, 15);
    const total = m * x + k;
    answer = x;
    stem = `Balance Puzzle: If ${m} × ★ + ${k} = ${total}, what number is ★?`;
    ruleText = `Subtract ${k}: ${total} − ${k} = ${m * x}. Divide by ${m}: ★ = ${answer}.`;
    hint1 = `Undo + ${k} first by subtracting ${k} from ${total}.`;
  } else {
    const speed = rng.nextIntRange(45, 75);
    const hours = rng.nextIntRange(3, 6);
    const extraMin = rng.pick([20, 30, 40]);
    answer = Math.round(speed * hours + (speed * extraMin) / 60);
    // Ensure clean integer
    const adjSpeed = extraMin === 30 ? speed * 2 : speed * 3;
    const finalSpeed = adjSpeed % 60 === 0 ? adjSpeed : 60;
    const finalAns = Math.round(finalSpeed * hours + (finalSpeed * extraMin) / 60);
    answer = finalAns;
    stem = `Transit Math: Moving at ${finalSpeed} km/h for ${hours}h ${extraMin}m covers how many km?`;
    ruleText = `${finalSpeed} × ${hours} = ${finalSpeed * hours} km, plus (${finalSpeed} × ${extraMin}/60) = ${finalAns} km.`;
    hint1 = `Break the time into ${hours} full hours plus ${extraMin} minutes (a fraction of an hour).`;
  }

  const distractors: number[] = [];
  for (const delta of [-10, -4, -2, 2, 4, 6, 10, 12]) {
    const cand = answer + delta;
    if (cand > 0 && cand !== answer && !distractors.includes(cand)) distractors.push(cand);
    if (distractors.length === 4) break;
  }
  const optionsInt = [...distractors, answer].sort((a, b) => a - b);
  const correctIndex = optionsInt.indexOf(answer);

  return {
    id: `gen_arith_${lvl}_${seed}`,
    area: 'quantitative',
    ageModes: EXPLORER_PLUS,
    difficultyLevel: lvl,
    itemRating: levelDefaultRating(lvl),
    language: 'en',
    type: 'MULTIPLE_CHOICE',
    stem,
    options: optionsInt.map(String),
    correctIndex,
    explanationSteps: ['Break the calculation into clear order-of-operations steps.', ruleText],
    hints: [hint1, 'Double-check mental arithmetic by estimating whether the answer should be odd or even.'],
    generatorName: 'arithmetic_challenge',
    generatorSeed: seed,
    variantGroup: `vg_arith_l${lvl}`,
    choiceReason: `Builds mental arithmetic agility at Intensity Level ${lvl}`,
  };
}

export function generateForArea(area: CognitiveAreaId, seed: number, level: number): QuestionItem | null {
  switch (area) {
    case 'quantitative':
      return seed % 2 === 0 ? generateArithmeticChallenge(seed, level) : generateNumberSeries(seed, level);
    case 'fluid':
      return generateMatrix(seed, level);
    case 'visual_spatial':
      return generateRotation(seed, level);
    case 'short_term':
      return generateMemoryGrid(seed, level);
    case 'working_memory':
      return generateWorkingMemoryOrder(seed, level);
    case 'processing_speed':
      return generateSymbolSearch(seed, level);
    case 'long_term':
      return generateLongTermPairs(seed, level);
    default:
      return null;
  }
}
