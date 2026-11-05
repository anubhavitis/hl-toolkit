import { Wrench } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { WalletButton } from "@/components/wallet-button";

export function Navbar() {
  return (
    <nav className="fixed top-4 inset-x-0 z-50 mx-auto w-[calc(100%-2rem)] max-w-xl rounded-full border bg-background/80 backdrop-blur shadow-sm px-4 py-2 flex items-center justify-between gap-2">
      <span className="flex min-w-0 items-center gap-2 font-semibold">
        <Wrench className="h-4 w-4 shrink-0" />
        <span className="truncate">HL ToolKit</span>
      </span>
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <ThemeToggle />
        <WalletButton />
      </div>
    </nav>
  );
}
