import type { ReactNode } from "react";

/** Auth pages ka saada frame: beech mein form, upar heading. */
export function AuthShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-[1240px] justify-center px-5 py-14 sm:py-20">
      <div className="w-full max-w-[26rem]">
        <h1 className="text-[2.4rem]">{title}</h1>
        <p className="mt-2 mb-8 text-slate">{description}</p>
        {children}
      </div>
    </div>
  );
}
