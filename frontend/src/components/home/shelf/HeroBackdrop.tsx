/**
 * Hero shelf ke peeche ka animated background (sirf CSS, koi JS nahi):
 * - teen dhundhle hare "roshni ke golay" jo dheere-dheere tairte hain,
 * - bade halke akshar (Latin + Devanagari) jo dheere upar uthte hain, jaise kitaab se nikle hon,
 * - shelf ke neeche ek halki takhti ki roshni.
 * prefers-reduced-motion par sab ruk jaata hai (globals.css).
 */
const GLYPHS = [
  { char: "अ", left: "6%", top: "58%", size: "13vw", delay: "0s", duration: "26s" },
  { char: "R", left: "19%", top: "12%", size: "8vw", delay: "-9s", duration: "31s" },
  { char: "क", left: "34%", top: "70%", size: "7vw", delay: "-4s", duration: "24s" },
  { char: "g", left: "62%", top: "8%", size: "10vw", delay: "-14s", duration: "29s" },
  { char: "ज्ञ", left: "78%", top: "60%", size: "12vw", delay: "-7s", duration: "33s" },
  { char: "&", left: "90%", top: "16%", size: "7vw", delay: "-18s", duration: "27s" },
];

export function HeroBackdrop() {
  return (
    <div aria-hidden className="hero-bg pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <span className="hero-blob hero-blob--a" />
      <span className="hero-blob hero-blob--b" />
      <span className="hero-blob hero-blob--c" />
      {GLYPHS.map((glyph) => (
        <span
          key={glyph.char}
          className="hero-glyph"
          style={{ left: glyph.left, top: glyph.top, fontSize: glyph.size, animationDelay: glyph.delay, animationDuration: glyph.duration }}
        >
          {glyph.char}
        </span>
      ))}
      <span className="hero-grain" />
      <span className="hero-plank" />
    </div>
  );
}
