import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The project ships a custom type scale, so tailwind-merge has to be told that
// text-micro / text-body / text-title / text-page are font sizes. Without this
// it treats them as text colours and drops them whenever a colour class
// (text-ink/75, text-white, ...) follows in the same cn() list.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["micro", "body", "title", "page"] }],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
