// The same ink and samples as the synchronous path. Return ownership
// of the completed pixels. This worker lives only during voyage entry.
import { reliefPixels } from './chart.js'
import { readRelief } from './relief.js'

self.onmessage = ({ data }) => {
  const pixels = reliefPixels(readRelief(data))
  self.postMessage(pixels, [pixels.buffer])
}
