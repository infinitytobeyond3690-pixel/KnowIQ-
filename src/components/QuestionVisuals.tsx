import React, { useState } from 'react';
import { RotateCcw, Eye } from 'lucide-react';
import { MatrixCell, QuestionItem } from '../types/knowiq';

const CELL_COLORS = ['#5C11ED', '#12B886', '#FF9F1C'];

export const MatrixCellSvg: React.FC<{ cell: MatrixCell; size?: number }> = ({ cell, size = 56 }) => {
  const color = CELL_COLORS[cell.colorIndex % CELL_COLORS.length];
  const patternId = `stripe_${cell.colorIndex}_${cell.shape}_${cell.count}`;

  const renderShape = (cx: number, cy: number, r: number, key: number) => {
    const fillAttr =
      cell.fill === 'solid' ? color : cell.fill === 'striped' ? `url(#${patternId})` : 'none';
    const strokeAttr = color;

    if (cell.shape === 'circle') {
      return <circle key={key} cx={cx} cy={cy} r={r} fill={fillAttr} stroke={strokeAttr} strokeWidth="2.5" />;
    }
    if (cell.shape === 'square') {
      return (
        <rect
          key={key}
          x={cx - r}
          y={cy - r}
          width={r * 2}
          height={r * 2}
          rx={2}
          fill={fillAttr}
          stroke={strokeAttr}
          strokeWidth="2.5"
        />
      );
    }
    if (cell.shape === 'triangle') {
      const pts = `${cx},${cy - r} ${cx + r},${cy + r} ${cx - r},${cy + r}`;
      return <polygon key={key} points={pts} fill={fillAttr} stroke={strokeAttr} strokeWidth="2.5" />;
    }
    const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
    return <polygon key={key} points={pts} fill={fillAttr} stroke={strokeAttr} strokeWidth="2.5" />;
  };

  const positions =
    cell.count === 1
      ? [[32, 32]]
      : cell.count === 2
        ? [
            [21, 32],
            [43, 32],
          ]
        : [
            [32, 19],
            [20, 43],
            [44, 43],
          ];
  const radius = cell.count === 1 ? 15 : cell.count === 2 ? 10 : 8.5;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="mx-auto">
      <defs>
        <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="3" />
        </pattern>
      </defs>
      <g transform={`rotate(${cell.rotationDeg} 32 32)`}>
        {positions.map(([cx, cy], idx) => renderShape(cx, cy, radius, idx))}
      </g>
    </svg>
  );
};

export const PolyominoSvg: React.FC<{
  cells: [number, number][];
  size?: number;
  highlightColor?: string;
}> = ({ cells, size = 64, highlightColor = '#5C11ED' }) => {
  const maxX = Math.max(2, ...cells.map((c) => c[0]));
  const maxY = Math.max(2, ...cells.map((c) => c[1]));
  const dim = Math.max(maxX, maxY) + 1;
  const pad = 6;
  const cellSize = (64 - pad * 2) / dim;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="mx-auto">
      {cells.map(([x, y], idx) => (
        <rect
          key={idx}
          x={pad + x * cellSize + 1.5}
          y={pad + y * cellSize + 1.5}
          width={cellSize - 3}
          height={cellSize - 3}
          rx={3}
          fill={highlightColor}
          stroke="#1E0B5C"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
};

export interface QuestionAnswerState {
  selectedMcqIndex: number | null;
  selectedGridIndices: number[];
  selectedOrderList: string[];
  selectedPairs: Record<number, number>;
}

export const QuestionInteractiveArea: React.FC<{
  question: QuestionItem;
  answerState: QuestionAnswerState;
  onChange: (next: QuestionAnswerState) => void;
  disabled: boolean;
  memoryFlashVisible: boolean;
  onReplayMemoryFlash: () => void;
}> = ({ question, answerState, onChange, disabled, memoryFlashVisible, onReplayMemoryFlash }) => {
  const [activeLeftPair, setActiveLeftPair] = useState<number | null>(null);
  const payload = question.visualPayload;

  if (question.type === 'PATTERN_MATRIX' && payload?.kind === 'MatrixGrid' && question.optionVisualCells) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto p-3 rounded-2xl bg-[var(--kq-surface-tint)] border border-[var(--kq-border)]">
          {payload.cells.map((cell, idx) => (
            <div
              key={idx}
              className="aspect-square rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)] flex items-center justify-center"
            >
              {cell ? (
                <MatrixCellSvg cell={cell} size={52} />
              ) : (
                <span className="text-xl font-display font-bold text-[#5C11ED]">?</span>
              )}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {question.optionVisualCells.map((cell, idx) => {
            const selected = answerState.selectedMcqIndex === idx;
            const isCorrect = disabled && idx === question.correctIndex;
            const isWrongSelected = disabled && selected && idx !== question.correctIndex;
            return (
              <button
                key={idx}
                disabled={disabled}
                onClick={() => onChange({ ...answerState, selectedMcqIndex: idx })}
                className={`min-h-[84px] p-3 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${
                  isCorrect
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : isWrongSelected
                      ? 'border-amber-500 bg-amber-500/10'
                      : selected
                        ? 'border-[#5C11ED] bg-[#5C11ED]/10 shadow-sm'
                        : 'border-[var(--kq-border)] bg-[var(--kq-surface)] hover:border-[#5C11ED]/60'
                }`}
              >
                <MatrixCellSvg cell={cell} size={54} />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (question.type === 'ROTATION_CHOICE' && payload?.kind === 'PolyominoRotation') {
    return (
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-[var(--kq-surface-tint)] border border-[var(--kq-border)] max-w-[220px] mx-auto">
          <span className="text-xs font-bold text-[var(--kq-muted)]">
            Original → Turn {payload.rotatedDegree}° CW
          </span>
          <div className="p-2 rounded-xl bg-[var(--kq-surface)] border border-[var(--kq-border)]">
            <PolyominoSvg cells={payload.targetShape} size={76} highlightColor="#5C11ED" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {payload.optionShapes.map((shape, idx) => {
            const selected = answerState.selectedMcqIndex === idx;
            const isCorrect = disabled && idx === question.correctIndex;
            const isWrongSelected = disabled && selected && idx !== question.correctIndex;
            return (
              <button
                key={idx}
                disabled={disabled}
                onClick={() => onChange({ ...answerState, selectedMcqIndex: idx })}
                className={`min-h-[92px] p-3 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${
                  isCorrect
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : isWrongSelected
                      ? 'border-amber-500 bg-amber-500/10'
                      : selected
                        ? 'border-[#5C11ED] bg-[#5C11ED]/10'
                        : 'border-[var(--kq-border)] bg-[var(--kq-surface)] hover:border-[#5C11ED]/60'
                }`}
              >
                <PolyominoSvg cells={shape} size={64} highlightColor="#B455FC" />
                <span className="text-xs font-bold text-[var(--kq-muted)]">{question.options[idx]}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (question.type === 'MEMORY_GRID' && payload?.kind === 'MemoryGrid') {
    const totalCells = payload.gridSize * payload.gridSize;
    return (
      <div className="space-y-4 flex flex-col items-center">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-[var(--kq-muted)]">
            {memoryFlashVisible
              ? 'Memorize the glowing tiles...'
              : `Selected ${answerState.selectedGridIndices.length} / ${payload.highlightedCells.length}`}
          </span>
          {!memoryFlashVisible && !disabled && (
            <button
              onClick={onReplayMemoryFlash}
              className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[var(--kq-surface-tint)] text-[#5C11ED] dark:text-[#B79CFF] flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" /> Peek again
            </button>
          )}
        </div>
        <div
          className="grid gap-2.5 p-3 rounded-2xl bg-[var(--kq-surface-tint)] border border-[var(--kq-border)]"
          style={{ gridTemplateColumns: `repeat(${payload.gridSize}, minmax(56px, 68px))` }}
        >
          {Array.from({ length: totalCells }, (_, idx) => {
            const isHighlighted = payload.highlightedCells.includes(idx);
            const isSelected = answerState.selectedGridIndices.includes(idx);
            const showLit = memoryFlashVisible ? isHighlighted : isSelected;
            const isMissed = disabled && isHighlighted && !isSelected;

            return (
              <button
                key={idx}
                disabled={disabled || memoryFlashVisible}
                onClick={() => {
                  const exists = answerState.selectedGridIndices.includes(idx);
                  const next = exists
                    ? answerState.selectedGridIndices.filter((x) => x !== idx)
                    : [...answerState.selectedGridIndices, idx];
                  onChange({ ...answerState, selectedGridIndices: next });
                }}
                className={`aspect-square rounded-xl border-2 transition-all ${
                  showLit
                    ? 'bg-[#5C11ED] border-[#CEF818] shadow-md scale-[0.98]'
                    : isMissed
                      ? 'bg-amber-400/40 border-amber-500'
                      : 'bg-[var(--kq-surface)] border-[var(--kq-border)] hover:border-[#5C11ED]/50'
                }`}
                aria-label={`Grid cell ${idx + 1}`}
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (question.type === 'ORDER_SEQUENCE' && payload?.kind === 'Sequence') {
    const remaining = payload.itemsToOrder.filter((item) => !answerState.selectedOrderList.includes(item));
    return (
      <div className="space-y-4">
        <div className="min-h-[60px] p-3 rounded-2xl bg-[var(--kq-surface-tint)] border border-[var(--kq-border)] flex flex-wrap items-center justify-center gap-2">
          {answerState.selectedOrderList.length === 0 ? (
            <span className="text-sm text-[var(--kq-muted)]">Tap items below in order...</span>
          ) : (
            answerState.selectedOrderList.map((val, idx) => (
              <span
                key={`${val}_${idx}`}
                className="px-3.5 py-2 rounded-xl bg-[#5C11ED] text-white font-bold text-base tabular-nums"
              >
                {val}
              </span>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {remaining.map((val) => (
            <button
              key={val}
              disabled={disabled}
              onClick={() =>
                onChange({ ...answerState, selectedOrderList: [...answerState.selectedOrderList, val] })
              }
              className="min-h-[48px] min-w-[56px] px-4 py-2 rounded-xl bg-[var(--kq-surface)] border-2 border-[var(--kq-border)] hover:border-[#5C11ED] text-lg font-bold text-[var(--kq-text)] tabular-nums"
            >
              {val}
            </button>
          ))}
          {!disabled && answerState.selectedOrderList.length > 0 && (
            <button
              onClick={() => onChange({ ...answerState, selectedOrderList: [] })}
              className="min-h-[48px] px-3 py-2 rounded-xl border border-[var(--kq-border)] text-xs font-bold text-[var(--kq-muted)] flex items-center gap-1 hover:bg-[var(--kq-surface-tint)]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>
    );
  }

  if (question.type === 'SYMBOL_SEARCH' && payload?.kind === 'SymbolSearch') {
    return (
      <div className="space-y-3 flex flex-col items-center">
        <p className="text-xs font-bold text-[var(--kq-muted)]">
          Selected {answerState.selectedGridIndices.length} of {payload.targetIndices.length} matching{' '}
          <span className="text-base text-[#5C11ED] dark:text-[#CEF818]">{payload.targetSymbol}</span>
        </p>
        <div className="grid grid-cols-4 gap-2.5 max-w-[300px] w-full">
          {payload.gridSymbols.map((sym, idx) => {
            const selected = answerState.selectedGridIndices.includes(idx);
            const isTarget = payload.targetIndices.includes(idx);
            return (
              <button
                key={idx}
                disabled={disabled}
                onClick={() => {
                  const exists = answerState.selectedGridIndices.includes(idx);
                  const next = exists
                    ? answerState.selectedGridIndices.filter((x) => x !== idx)
                    : [...answerState.selectedGridIndices, idx];
                  onChange({ ...answerState, selectedGridIndices: next });
                }}
                className={`min-h-[56px] rounded-xl border-2 text-2xl flex items-center justify-center transition-all ${
                  disabled && isTarget
                    ? 'border-emerald-500 bg-emerald-500/15'
                    : selected
                      ? 'border-[#5C11ED] bg-[#5C11ED]/15 text-[#5C11ED] dark:text-[#CEF818]'
                      : 'border-[var(--kq-border)] bg-[var(--kq-surface)] text-[var(--kq-text)] hover:border-[#5C11ED]/50'
                }`}
              >
                {sym}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (question.type === 'PAIRS_MATCH' && payload?.kind === 'Pairs') {
    return (
      <div className="space-y-3">
        <p className="text-xs font-semibold text-[var(--kq-muted)] text-center">
          Tap a word on the left, then tap its matching partner on the right.
        </p>
        <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
          <div className="space-y-2.5">
            {payload.leftItems.map((word, lIdx) => {
              const matchedRightIdx = answerState.selectedPairs[lIdx];
              const isActive = activeLeftPair === lIdx;
              return (
                <button
                  key={word}
                  disabled={disabled}
                  onClick={() => setActiveLeftPair(lIdx)}
                  className={`w-full min-h-[50px] px-3 py-2 rounded-xl border-2 text-base font-bold text-left flex items-center justify-between transition-all ${
                    isActive
                      ? 'border-[#5C11ED] bg-[#5C11ED] text-white'
                      : matchedRightIdx !== undefined
                        ? 'border-emerald-500/70 bg-emerald-500/10 text-[var(--kq-text)]'
                        : 'border-[var(--kq-border)] bg-[var(--kq-surface)] text-[var(--kq-text)]'
                  }`}
                >
                  <span>{word}</span>
                  {matchedRightIdx !== undefined && (
                    <span className="text-xs opacity-80">→ {payload.rightItems[matchedRightIdx]}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="space-y-2.5">
            {payload.rightItems.map((word, rIdx) => {
              const isLinked = Object.values(answerState.selectedPairs).includes(rIdx);
              return (
                <button
                  key={word}
                  disabled={disabled || activeLeftPair === null}
                  onClick={() => {
                    if (activeLeftPair === null) return;
                    const nextPairs = { ...answerState.selectedPairs, [activeLeftPair]: rIdx };
                    onChange({ ...answerState, selectedPairs: nextPairs });
                    setActiveLeftPair(null);
                  }}
                  className={`w-full min-h-[50px] px-3 py-2 rounded-xl border-2 text-base font-bold transition-all ${
                    isLinked
                      ? 'border-[#5C11ED]/60 bg-[#5C11ED]/10 text-[var(--kq-text)]'
                      : activeLeftPair !== null
                        ? 'border-[#5C11ED] bg-[var(--kq-surface)] text-[var(--kq-text)] hover:bg-[#5C11ED]/10'
                        : 'border-[var(--kq-border)] bg-[var(--kq-surface)] text-[var(--kq-muted)]'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {question.options.map((opt, idx) => {
        const selected = answerState.selectedMcqIndex === idx;
        const isCorrect = disabled && idx === question.correctIndex;
        const isWrongSelected = disabled && selected && idx !== question.correctIndex;
        const isFifth = question.options.length === 5 && idx === 4;
        return (
          <button
            key={idx}
            disabled={disabled}
            onClick={() => onChange({ ...answerState, selectedMcqIndex: idx })}
            className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border-2 text-left font-bold text-base sm:text-lg transition-all flex items-center gap-3 ${
              isFifth ? 'sm:col-span-2' : ''
            } ${
              isCorrect
                ? 'border-emerald-500 bg-emerald-500/10 text-[var(--kq-text)]'
                : isWrongSelected
                  ? 'border-amber-500 bg-amber-500/10 text-[var(--kq-text)]'
                  : selected
                    ? 'border-[#5C11ED] bg-[#5C11ED]/10 text-[var(--kq-text)] shadow-sm'
                    : 'border-[var(--kq-border)] bg-[var(--kq-surface)] text-[var(--kq-text)] hover:border-[#5C11ED]/60'
            }`}
          >
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                selected ? 'bg-[#5C11ED] text-white' : 'bg-[var(--kq-surface-tint)] text-[var(--kq-muted)]'
              }`}
            >
              {String.fromCharCode(65 + idx)}
            </span>
            <span className="leading-relaxed">{opt}</span>
          </button>
        );
      })}
    </div>
  );
};
