import { useRef, useState } from "react";
import { ClipboardPaste, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addressError, normalizeAddress } from "@/lib/address";

type AddressInputProps = { id: string; value: string; onChange: (address: string) => void };

export function AddressInput({ id, value, onChange }: AddressInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const [pasteBlocked, setPasteBlocked] = useState(false);

  const error = addressError(value);

  const update = (text: string) => {
    setPasteBlocked(false);
    onChange(normalizeAddress(text));
  };

  const paste = async () => {
    try {
      update(await navigator.clipboard.readText());
    } catch {
      setPasteBlocked(true);
      input.current?.focus();
    }
  };

  const clear = () => {
    update("");
    input.current?.focus();
  };

  return (
    <>
      <div className="flex items-center border-b border-input transition-colors focus-within:border-primary">
        <Input
          ref={input}
          id={id}
          className="min-w-0 flex-1 text-ellipsis border-0 font-mono text-base uppercase placeholder:normal-case text-foreground/75 focus:text-foreground/90 dark:text-foreground/65 dark:focus:text-foreground/90"
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => update(e.target.value)}
        />
        {value && (
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label="Clear address" title="Clear" onClick={clear}>
            <X className="h-4 w-4" />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground" aria-label="Paste address" title="Paste" onClick={paste}>
          <ClipboardPaste className="h-4 w-4" />
        </Button>
      </div>
      {pasteBlocked ? (
        <p className="text-destructive">Your browser blocked pasting. Paste with the keyboard instead.</p>
      ) : (
        error && <p className="text-destructive">{error}</p>
      )}
    </>
  );
}
