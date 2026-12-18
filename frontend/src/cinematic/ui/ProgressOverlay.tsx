/**
 * A dev-only readout of the camera rigs.
 *
 * Shows each section's progress plus the active camera's position, focal length and
 * look-at point, so a phase can be checked without guessing. Removed for production.
 */

import { useState } from 'react'
import type { CameraSample } from '../scene/SceneStage'

/** Format a vector to two decimals for a compact readout. */
function vec(values: [number, number, number]): string {
  return values.map((value) => value.toFixed(2)).join(', ')
}

export function CameraOverlay({ sample }: { sample: CameraSample | null }) {
  const [open, setOpen] = useState(false)

  if (!import.meta.env.DEV) return null
  if (!sample) return null

  return (
    <div
      style={{
        position: 'fixed',
        left: '1rem',
        bottom: '1rem',
        zIndex: 30,
        fontFamily: 'ui-monospace, monospace',
        fontSize: '11px',
        lineHeight: 1.6,
        color: 'var(--rr-cool-grey)',
        background: 'rgba(31,29,31,.72)',
        padding: open ? '.5rem .75rem' : '.25rem .5rem',
        borderRadius: '.3rem',
        pointerEvents: 'auto',
        // Collapsed by default: this is a development aid, never page content.
        opacity: open ? 1 : 0.45,
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        style={{ color: 'var(--rr-ink)', cursor: 'pointer', display: 'block', marginBottom: open ? '.3rem' : 0 }}
      >
        camera S{sample.section + 1} {open ? '−' : '+'}
      </button>
      {open ? (
        <div>
          {sample.progress.map((value, index) => (
            <div key={index}>
              S{index + 1}: {value.toFixed(3)}
            </div>
          ))}
          <div style={{ marginTop: '.3rem', color: 'var(--rr-ink)' }}>pos {vec(sample.position)}</div>
          <div>focus {vec(sample.focus)}</div>
          <div>focal {sample.focal.toFixed(1)}mm</div>
          {sample.handover ? (
            <div>
              handover {sample.handover.map((value) => value.toFixed(3)).join(' / ')}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
