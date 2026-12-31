// Send the ink first so the port picker never waits for the GPU layout.
// Only the little half-float converter is needed in this worker.
import { DataUtils } from 'three/src/extras/DataUtils.js'
import { reliefPixels } from './chart.js'
import { readRelief } from './relief.js'

self.onmessage = ({ data }) => {
  const survey = readRelief(data)
  const pixels = reliefPixels(survey)
  self.postMessage({ pixels }, [pixels.buffer])
  const surface = survey.textureData(DataUtils.toHalfFloat)
  self.postMessage({ surface }, [surface.buffer])
  self.close()
}
