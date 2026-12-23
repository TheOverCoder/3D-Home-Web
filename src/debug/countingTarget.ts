// Where a dev page counts what the camera draws, so the frame on the screen stays: a strip one pixel wide and as tall as
// the picture. Its height matters: the drawing pass chooses how light a copy each thing is drawn as by the pixels it
// takes (src/lib/visibility/pass.ts), so into a target of 4×4 everything was drawn as if it were far off, and the count
// came out at 61,000 triangles where the picture draws 150,000.

import { WebGLRenderTarget } from 'three'

/** The strip; `setSize(1, <the picture's height>)` before each count. */
export const countingTarget = () => new WebGLRenderTarget(1, 1)
