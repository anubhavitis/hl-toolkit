import { HttpTransport, InfoClient } from "@nktkas/hyperliquid";

export const DEFAULT_TARGET = "0xe11A405e62Cff89A4148a6D5c345BE8646705b8d" as const;

export const transport = new HttpTransport();
export const info = new InfoClient({ transport });
