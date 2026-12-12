/** Class names jodne ka chhota helper: cn("a", false && "b", "c") -> "a c" */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
