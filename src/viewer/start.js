// Staging boundary for the first build. Do not fetch the game as a fallback.
const cover = document.querySelector('#loading')
cover.innerHTML = `<section id="viewer-preview">
  <img src="/mark.svg" alt="" />
  <h1>Aurelia</h1>
  <p>The lighter ship model is still being prepared. For now you can explore the ship in the full game's Sandbox Mode.</p>
  <button>Full game options</button>
</section>`
const button = cover.querySelector('button')
button.onclick = () => {
  const url = new URL(location.href)
  url.searchParams.set('experience', 'choose')
  location.replace(url)
}
button.focus()
