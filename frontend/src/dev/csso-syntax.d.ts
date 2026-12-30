// csso ships its parser as "csso/syntax" without types; only parse is used here.
declare module 'csso/syntax' {
  export function parse(
    css: string,
    options?: { positions?: boolean; onParseError?: (e: { message: string; rawMessage?: string; line?: number; column?: number }) => void },
  ): unknown;
}
