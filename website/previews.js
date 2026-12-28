const stills = {
  rider: 'A rain-soaked courier in black ink',
  bike: 'A courier riding a white motorcycle through the city',
  city: 'A winding highway between skyscrapers',
  escape: 'The rider accelerates toward the skyline',
}
const videos = {
  rush: 'Highway chase animation',
  midnight: 'Midnight Run, the finished manga short',
}

// Media stays out of graph snapshots and the standalone editor. Only load a
// clip when it enters the viewport and stop decoding as soon as it leaves.
export function setupPreviews(frame, reduced) {
  const button = document.getElementById('clips')
  const info = document.getElementById('sample-info')
  const visible = new Set()
  let paused = reduced.matches
  function sync() {
    button.textContent = paused ? 'Play videos' : 'Pause videos'
    for (const clip of visible) {
      if (paused || document.hidden) clip.pause()
      else if (clip.paused)
        clip.play().catch((error) => {
          if (error.name !== 'AbortError' && clip.isConnected && visible.has(clip) && !document.hidden) {
            paused = true
            sync()
          }
        })
    }
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const clip = entry.target
      if (entry.isIntersecting && clip.isConnected) visible.add(clip)
      else {
        visible.delete(clip)
        clip.pause()
        if (!clip.isConnected) observer.unobserve(clip)
      }
    }
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', () => {
    paused = reduced.matches
    sync()
  })
  button.onclick = () => {
    paused = !paused
    sync()
  }
  sync()
  frame.preview = (body, name) => {
    const doc = body.ownerDocument
    if (Object.hasOwn(stills, name)) {
      const image = doc.createElement('img')
      image.className = 'illustration'
      image.alt = stills[name]
      image.draggable = false
      image.src = '/manga-' + name + '.jpg'
      body.append(image)
    } else if (Object.hasOwn(videos, name)) {
      const clip = doc.createElement('video')
      clip.className = 'illustration'
      clip.setAttribute('aria-label', videos[name])
      clip.muted = clip.playsInline = clip.loop = true
      clip.preload = 'none'
      clip.poster = '/manga-' + name + '.jpg'
      clip.src = '/manga-' + name + '.webm'
      body.append(clip)
      observer.observe(clip)
    }
  }
  return (graph) => {
    info.hidden = graph.nodes.some(
      (n) => (!n.data.format || n.data.format === 'plain') && Object.hasOwn(videos, n.data.preview),
    )
    button.hidden = !info.hidden
  }
}
