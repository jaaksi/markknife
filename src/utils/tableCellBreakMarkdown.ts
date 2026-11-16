import { advanceMarkdownFence, type MarkdownFence } from "./markdownFences";
import { isTableBodyLine, isTableStart } from "./markdownTables";

const CELL_BREAK_TOKEN = "\uE000MARKKNIFECELLBREAK\uE001";
const INLINE_CODE_OR_BREAK = /(`+)[^`]*?\1|\\<|<br\s*\/?>/giu;

function protectCellBreaks(line: string): string {
	return line.replace(INLINE_CODE_OR_BREAK, (token) =>
		/^<br/iu.test(token) ? CELL_BREAK_TOKEN : token,
	);
}

interface TableScanState {
	fence: MarkdownFence | null;
	inTable: boolean;
}

interface TableLineContext {
	line: string;
	nextLine: string;
	state: TableScanState;
}

function processTableLine({ line, nextLine, state }: TableLineContext): string {
	if (/^\r?\n$/u.test(line)) return line;
	const nextFence = advanceMarkdownFence(line, state.fence);
	const fenced = state.fence !== null || nextFence !== null;
	state.fence = nextFence;
	if (fenced) {
		state.inTable = false;
		return line;
	}
	const tableStart = isTableStart({ line, nextLine });
	state.inTable = tableStart || (state.inTable && isTableBodyLine(line));
	return state.inTable ? protectCellBreaks(line) : line;
}

/** Keep table breaks out of BlockNote's HTML-stripping Markdown parser. */
export function preProcessTableCellBreaks(markdown: string): string {
	const lines = markdown.split(/(\r?\n)/u);
	const state: TableScanState = { fence: null, inTable: false };
	return lines
		.map((line, index) =>
			processTableLine({ line, nextLine: lines.at(index + 2) ?? "", state }),
		)
		.join("");
}

function restoreArray(values: unknown[]): unknown[] {
	let changed = false;
	const restored = values.map((value) => {
		const next = restoreCellBreakValue(value);
		changed ||= next !== value;
		return next;
	});
	return changed ? restored : values;
}

function restoreObject(
	value: Record<string, unknown>,
): Record<string, unknown> {
	let changed = false;
	const restored = Object.fromEntries(
		Object.entries(value).map(([key, item]) => {
			const next = restoreCellBreakValue(item);
			changed ||= next !== item;
			return [key, next];
		}),
	);
	return changed ? restored : value;
}

function restoreCellBreakValue(value: unknown): unknown {
	if (typeof value === "string")
		return value.replaceAll(CELL_BREAK_TOKEN, "\n");
	if (Array.isArray(value)) return restoreArray(value);
	if (typeof value !== "object" || value === null) return value;
	return restoreObject(value as Record<string, unknown>);
}

export function injectTableCellBreaks(blocks: unknown[]): unknown[] {
	return restoreArray(blocks);
}

// 与 "<br>" 等长(4 个字符):导出器按字符串长度对齐表格列宽,等长才能在替换后保持对齐。
const SERIALIZED_CELL_BREAK_TOKEN = "\uE000BR\uE001";

function protectSerializedCellBreaks(value: unknown): unknown {
	if (typeof value === "string")
		return value.includes("\n")
			? value.replaceAll("\n", SERIALIZED_CELL_BREAK_TOKEN)
			: value;
	if (Array.isArray(value)) {
		const next = value.map(protectSerializedCellBreaks);
		return next.some((item, index) => item !== value[index]) ? next : value;
	}
	if (typeof value !== "object" || value === null) return value;
	let changed = false;
	const next = Object.fromEntries(
		Object.entries(value).map(([key, item]) => {
			const protectedItem = protectSerializedCellBreaks(item);
			changed ||= protectedItem !== item;
			return [key, protectedItem];
		}),
	);
	return changed ? next : value;
}

function protectTableBlockCellBreaks(block: unknown): unknown {
	if (typeof block !== "object" || block === null) return block;
	const record = block as Record<string, unknown>;
	if (record.type === "table") {
		const content = protectSerializedCellBreaks(record.content);
		return content === record.content ? block : { ...record, content };
	}
	if (!Array.isArray(record.children)) return block;
	const children = protectTableCellBreaksForSerialization(record.children);
	return children === record.children ? block : { ...record, children };
}

/**
 * MarkKnife 用 BlockNote 自带的导出器序列化,它会丢掉表格单元格里的硬换行。
 * 导出前把单元格文本中的换行换成占位符,导出后再由 restoreSerializedTableCellBreaks 写成 <br>,
 * 与 preProcessTableCellBreaks 的解析方向对称。
 */
export function protectTableCellBreaksForSerialization(blocks: unknown[]): unknown[] {
	let changed = false;
	const next = blocks.map((block) => {
		const protectedBlock = protectTableBlockCellBreaks(block);
		changed ||= protectedBlock !== block;
		return protectedBlock;
	});
	return changed ? next : blocks;
}

export function restoreSerializedTableCellBreaks(markdown: string): string {
	return markdown.replaceAll(SERIALIZED_CELL_BREAK_TOKEN, "<br>");
}
