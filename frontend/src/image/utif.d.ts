// Just the parts of utif (TIFF decoder) that io.ts uses.
declare module 'utif' {
  interface IFD {
    width: number;
    height: number;
    t256?: number[];
    [tag: string]: unknown;
  }
  const UTIF: {
    decode(buf: ArrayBuffer): IFD[];
    decodeImage(buf: ArrayBuffer, ifd: IFD): void;
    toRGBA8(ifd: IFD): Uint8Array;
  };
  export default UTIF;
}
