"use client";
import { useState, useTransition } from "react";
import { SearchField, type SearchFieldProps } from "@/components/ui/SearchField";

/**
 * Search field that keeps its own text and hands the query on in a transition: a keystroke paints
 * at once, whatever it filters follows without blocking the next one. A `value` changed from
 * outside (cleared, back/forward) is adopted once our own changes have landed.
 */
export function QueryField({ value, onChange, ref, ...rest }: SearchFieldProps & { ref?: React.Ref<HTMLInputElement> }) {
  const [text, setText] = useState(value);
  const [pending, startTransition] = useTransition();
  if (!pending && text !== value) setText(value);
  return (
    <SearchField
      ref={ref}
      value={text}
      onChange={(q) => {
        setText(q);
        startTransition(() => onChange(q));
      }}
      {...rest}
    />
  );
}
