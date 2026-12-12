/** All offsets use UTF-16, matching JS string indexing, VS Code and Rider. */
export interface WangSymbol {
    name: string;
    kind: string;
    offsets: number[];
}
export interface Highlight { start: number; end: number; kind: string }
export interface Edit { start: number; end: number; text: string }

interface Native {
    memory: WebAssembly.Memory;
    reserve(len: number): number;
    execute(): number;
    result_ptr(): number;
}

export async function createWang(bytes: BufferSource) {
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const api = instance.exports as unknown as Native;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    function call<T>(op: string, text: string, options = {}): T {
        const input = encoder.encode(JSON.stringify({ op, text, ...options }));
        const ptr = api.reserve(input.length);
        new Uint8Array(api.memory.buffer, ptr, input.length).set(input);
        const length = api.execute();
        const result = JSON.parse(decoder.decode(new Uint8Array(api.memory.buffer, api.result_ptr(), length)));
        if (result.error) throw new Error(result.error);
        return result.value;
    }

    const symbols = (text: string) => call<WangSymbol[]>('symbols', text);
    const symbolAt = (text: string, offset: number) => symbols(text).find(
        s => s.offsets.some(p => offset >= p && offset < p + s.name.length)
    );
    return {
        format: (text: string) => call<string>('format', text),
        highlight: (text: string) => call<Highlight[]>('highlight', text),
        symbols, symbolAt,
        definition: (text: string, offset: number) => symbolAt(text, offset)?.offsets[0],
        references: (text: string, offset: number) => symbolAt(text, offset)?.offsets.slice(1) ?? [],
        rename(text: string, offset: number, name: string): Edit[] {
            if (!Number.isInteger(offset) || offset < 0 || offset >= text.length) throw new RangeError('Invalid offset');
            const s = call<WangSymbol>('rename', text, { offset, name });
            return s.offsets.map(start => ({ start, end: start + s.name.length, text: name }))
                .sort((a, b) => b.start - a.start);
        }
    };
}
