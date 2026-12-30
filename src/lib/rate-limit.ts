import type { Address } from "viem";
import { info } from "@/lib/hl";

export type RateLimit = {
  cumVlm: string;
  nRequestsUsed: number;
  nRequestsCap: number;
  nRequestsSurplus: number;
};

export const fetchRateLimit = (user: Address): Promise<RateLimit> => info.userRateLimit({ user });

export const available = (limit: RateLimit) => limit.nRequestsCap - limit.nRequestsUsed + limit.nRequestsSurplus;
