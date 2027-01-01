import { button } from './book.js'
import { clockTime, kmh } from './readings.js'
import { ports } from './route.js'
import { impactCamera } from './impact-camera.js'
import { impactArt } from './impact-art.js'
import { impactAudio } from './impact-audio.js'
import './incident.css'

const titles = {
  lark: 'Lark down',
  pirates: 'Aurelia lost',
  ridge: 'Mountain strike',
  water: 'Water impact',
  ground: 'Ground strike',
}

export function impactSheet(run, last) {
  const { kind, hit, ground } = run.impact
  const pause = !run.impact.done
  const port = ports[run.from].name
  const freight = run.kind === 'freight'
  const result =
    run.delivery?.paidAt != null || run.job?.calls?.length
      ? 'You keep your earnings. Recover at ' + port + ' to settle fuel and service costs.'
      : freight
        ? 'Order ' +
          run.job.id +
          ' lost. No payment or repair charge. Return to ' +
          port +
          ' with your upgrades and ' +
          run.balance.toLocaleString('en-GB') +
          ' ℳ.'
        : 'Practice ended. Restart from ' +
          port +
          ' with the same weather, time compression and collision mode.'
  return `<div class="overline">LZ 131 &nbsp; / &nbsp; ${clockTime(run.clock.utcMs)} UTC</div>
    <h2>${pause ? 'Passage paused' : titles[kind]}</h2>
    <p class="contact-reading"><b>${hit.part}</b> · ${kmh(ground.speed)} km/h over ground · ${Math.round(hit.altitude).toLocaleString('en-GB')} m ASL</p>
    ${pause ? '' : '<p>' + result + '</p>'}
    <div class="foot">
      ${
        pause
          ? button('skip', 'Skip sequence') + button('close', 'Resume', 'gold')
          : (kind === 'pirates' ? button('retry-raid', 'Retry raid', 'gold') : '') +
            (freight ? '' : button('viewer', 'Main Menu')) +
            (last ? button('last-save', 'Load last save') : '') +
            (freight
              ? button('recover', 'Recover at port', kind === 'pirates' ? '' : 'gold')
              : button('restart', 'Restart', 'gold'))
      }
    </div>`
}

// One shot, with its own camera. OrbitControls never writes into it.
// The particles are attached to the terrain so skid marks stay behind.
export function incident({ ambience, controls, touch, skip }) {
  const band = document.createElement('section')
  band.id = 'incident'
  band.hidden = true
  band.innerHTML = `<div role="status"><small></small><strong></strong></div>
    <button>Skip ${touch ? '' : '<kbd>Space</kbd>'}</button><i></i>`
  document.body.append(band)
  band.querySelector('button').onclick = skip
  const progress = band.querySelector('i')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let lens, fx, sound
  function start(film, terrain) {
    document.body.classList.add('impact')
    controls.enabled = false
    const { hit, kind } = film
    band.querySelector('small').textContent = titles[kind]
    band.querySelector('strong').textContent = hit.part + ' · ' + kmh(film.ground.speed) + ' km/h'
    lens = impactCamera(film)
    if (!reduced.matches && kind !== 'pirates') {
      fx = impactArt(film, terrain)
      sound = impactAudio(film, ambience)
    }
  }
  function update(run, root, sky) {
    const film = run.impact
    band.hidden = film.done || run.paused
    progress.style.transform = 'scaleX(' + film.time / film.duration + ')'
    lens.update(run.ship, root.quaternion)
    fx?.update(run.ship, sky)
    sound?.update(run.paused)
  }
  function clear() {
    if (!lens) return
    controls.enabled = true
    document.body.classList.remove('impact')
    band.hidden = true
    fx?.dispose()
    sound?.dispose()
    lens = fx = sound = null
  }
  return {
    start,
    update,
    clear,
    get active() {
      return !!lens
    },
    get camera() {
      return lens?.camera
    },
    get reduced() {
      return reduced.matches
    },
  }
}
