export enum ListedWallet {
  Rainbow = "rainbow",
  Injected = "injected",
}

export type InjectedProvider = { isRainbow?: boolean };

type Environment = { isPhone: boolean; injected?: InjectedProvider; hasProjectId: boolean };

export function listedWallets({ isPhone, injected, hasProjectId }: Environment): ListedWallet[] {
  if (isPhone && injected) return [injected.isRainbow ? ListedWallet.Rainbow : ListedWallet.Injected];
  return hasProjectId ? [ListedWallet.Rainbow] : [];
}
