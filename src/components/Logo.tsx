// The wordmark: TUPINI in ink, MANGA on a red plate, both cut by one blade
// stroke that leaves the upper half slightly off.
import React, { useId } from "react";
import Svg, { ClipPath, Defs, G, Path, Polygon } from "react-native-svg";
import { CAP, LETTERS, type Letter } from "../theme/letters";
import { useTheme } from "../theme/theme";

const GAP = 3;
function layout(word: string): { letters: { ch: Letter; x: number }[]; width: number } {
  let x = 0;
  const letters = [...word].map((ch) => {
    const at = { ch: ch as Letter, x };
    x += LETTERS[ch as Letter].w + GAP;
    return at;
  });
  return { letters, width: x - GAP };
}
export const TUPINI = layout("TUPINI");
export const MANGA = layout("MANGA");

const PAD = 16;
const PLATE_H = CAP + PAD * 2;
const SKEW = 20;
/** Size of the one-line wordmark in letter units. */
const W = TUPINI.width + 22 + MANGA.width + 56;
const H = PLATE_H + 8;

function Mark({ ink }: { ink: string }) {
  const plateX = TUPINI.width + 12;
  const plateW = MANGA.width + 44;
  return (
    <>
      {TUPINI.letters.map(({ ch, x }, i) => (
        <Path key={i} d={LETTERS[ch].d} fill={ink} transform={`translate(${x} ${PAD + 4})`} />
      ))}
      <Polygon
        points={`${plateX + SKEW},4 ${plateX + plateW},4 ${plateX + plateW - SKEW},${4 + PLATE_H} ${plateX},${4 + PLATE_H}`}
        fill="#DE1021"
      />
      {MANGA.letters.map(({ ch, x }, i) => (
        <Path key={i} d={LETTERS[ch].d} fill="#FFFFFF" transform={`translate(${plateX + 22 + x} ${PAD + 4})`} />
      ))}
    </>
  );
}

export function Logo({ width, ink }: { width: number; ink?: string }) {
  const { c } = useTheme();
  const id = useId().replace(/[^\w]/g, "");
  const color = ink ?? c.ink;
  // The cut runs from the lower left to the upper right.
  const left = H * 0.66;
  const right = H * 0.36;
  return (
    <Svg width={width} height={(width * H) / W} viewBox={`-4 0 ${W + 8} ${H}`} accessibilityRole="image" accessibilityLabel="TupiniManga">
      <Defs>
        <ClipPath id={`${id}a`}>
          <Polygon points={`-20,-20 ${W + 20},-20 ${W + 20},${right - 1.6} -20,${left - 1.6}`} />
        </ClipPath>
        <ClipPath id={`${id}b`}>
          <Polygon points={`-20,${left + 1.6} ${W + 20},${right + 1.6} ${W + 20},${H + 20} -20,${H + 20}`} />
        </ClipPath>
      </Defs>
      <G transform="translate(5 -1)">
        <G clipPath={`url(#${id}a)`}>
          <Mark ink={color} />
        </G>
      </G>
      <G clipPath={`url(#${id}b)`}>
        <Mark ink={color} />
      </G>
    </Svg>
  );
}
