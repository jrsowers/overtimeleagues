/**
 * A slanted football field for dark backgrounds: a line every five yards, a tick
 * for every single yard, and numbers split across the ten-yard lines with an
 * arrow toward the nearer goal. Everything is measured in --yd, so the numbers
 * cannot drift off their lines. Two fields are laid end to end, and `drift`
 * moves along exactly one of them, so the loop has no seam.
 */
const NUMBERS = [10, 20, 30, 40, 50, 40, 30, 20, 10, 0]

export function Gridiron({ motion = 'still', faint }: { motion?: 'still' | 'run' | 'drift'; faint?: boolean }) {
  return (
    <div aria-hidden className="gridiron" data-faint={faint || undefined}>
      <div className="gridiron-track" data-motion={motion}>
        <div className="gridiron-lines" />
        {['top', 'bottom'].map((row) =>
          [...NUMBERS, ...NUMBERS].map(
            (n, i) =>
              n > 0 && (
                <span
                  key={`${row}${i}`}
                  className="gridiron-number"
                  data-row={row}
                  style={{ '--at': (i + 1) * 10 } as React.CSSProperties}
                >
                  {n < 50 && <i data-side={i % 10 < 4 ? 'left' : 'right'} />}
                  <b>{String(n)[0]}</b>
                  <b>0</b>
                </span>
              ),
          ),
        )}
      </div>
    </div>
  )
}
