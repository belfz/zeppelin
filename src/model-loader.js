import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function loadModel(url, id, progress) {
  const loader = new GLTFLoader()
  const data = document.getElementById(id)
  if (!data)
    return loader.loadAsync(url, (e) => {
      if (progress && e.total) progress.value = e.loaded / e.total
    })
  // Decode whole base64 quartets in small blocks. Release the DOM copy
  // before parsing the GLB and never construct a second, uncompressed URL.
  const source = data.textContent
  data.remove()
  let offset = 0
  const stream = new ReadableStream({
    pull(controller) {
      const chunk = source.slice(offset, offset + 262144)
      if (!chunk) return controller.close()
      if (Uint8Array.fromBase64) controller.enqueue(Uint8Array.fromBase64(chunk))
      else {
        const bytes = atob(chunk)
        const block = new Uint8Array(bytes.length)
        for (let i = 0; i < bytes.length; i++) block[i] = bytes.charCodeAt(i)
        controller.enqueue(block)
      }
      offset += chunk.length
      if (progress) progress.value = offset / source.length
    },
  })
  const glb = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return loader.parseAsync(glb, '')
}
