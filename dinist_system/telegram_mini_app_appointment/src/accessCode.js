import patientLogo from './assets/patient-logo.png'
import './accessCode.css'
import { welcomeSlides } from './welcomeSlides.js'

// Load decorative photos independently. The solid header stays visible on failure.
function mountPhotos(header) {
  const layer = header.querySelector('.code-photos')
  const photos = welcomeSlides.map(([, , src]) => {
    const image = new Image()
    image.alt = ''
    image.src = src
    return image
  })
  Promise.allSettled(photos.map(image => image.decode())).then(results => {
    if (!header.isConnected) return
    const loaded = photos.filter((_, i) => results[i].status === 'fulfilled')
    if (!loaded.length) return
    layer.append(...loaded)
    if (loaded.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const duration = 7000 * loaded.length
    loaded.forEach((image, i) => image.animate([
      { opacity: 0 }, { opacity: 1, offset: 600 / duration },
      { opacity: 1, offset: 7000 / duration }, { opacity: 0, offset: 7600 / duration },
      { opacity: 0 },
    ], { duration, delay: i * 7000 - 600, iterations: Infinity }))
  })
}

export function mountAccessCode(container, labels, onSubmit, changeLanguage, language) {
  container.innerHTML = `
    <section class="code-screen">
      <header>
        <div class="code-photos" aria-hidden="true"></div>
        <div class="code-bar">
          <strong><img src="${patientLogo}" width="30" height="30" alt=""><span data-copy="clinic"></span></strong>
          <nav>
            <button type="button" lang="km"><img src="/flags_language/khmer.png" alt=""><span data-copy="khmer"></span></button>
            <button type="button" lang="en"><img src="/flags_language/uk.svg" alt=""><span data-copy="english"></span></button>
          </nav>
        </div>
      </header>
      <form method="post">
        <h1 data-copy="welcome"></h1>
        <h2 id="code-label" data-copy="enterCode"></h2>
        <div class="code-boxes">
          <input type="text" inputmode="numeric" autocomplete="one-time-code" aria-labelledby="code-label" aria-describedby="code-help code-error" required pattern="[0-9]{6}">
          ${'<span aria-hidden="true"></span>'.repeat(6)}
        </div>
        <p id="code-error" role="alert"></p>
        <button class="code-submit" data-copy="login"></button>
        <p id="code-help" data-copy="accessHelp"></p>
        <p class="code-tip"><span data-copy="noCode"></span></p>
      </form>
    </section>`
  const form = container.querySelector('form')
  const input = form.querySelector('input')
  const cells = [...form.querySelectorAll('.code-boxes span')]
  const error = form.querySelector('#code-error')
  const submit = form.querySelector('button')
  mountPhotos(container.querySelector('header'))

  // Update labels without replacing the input, contact link or slideshow.
  function update(next, locale, submitCode = onSubmit, switchLanguage = changeLanguage) {
    const key = Object.keys(labels).find(key => labels[key] === error.textContent)
    labels = next
    language = locale
    onSubmit = submitCode
    changeLanguage = switchLanguage
    if (key) error.textContent = labels[key]
    for (const node of container.querySelectorAll('[data-copy]')) {
      node.textContent = labels[node.dataset.copy]
    }
    if (submit.disabled) submit.textContent = labels.saving
    const nav = container.querySelector('nav')
    nav.setAttribute('aria-label', labels.language)
    nav.dataset.language = locale
    for (const button of nav.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.lang === locale))
      button.onclick = () => { if (button.lang !== language) changeLanguage(button.lang) }
    }
  }
  update(labels, language)

  function paint() {
    const index = Math.min(input.selectionStart, 5)
    cells.forEach((cell, position) => {
      cell.textContent = input.value[position] ?? ''
      cell.classList.toggle('current', position === index)
    })
  }

  input.oninput = () => {
    input.value = input.value.replace(/[០-៩]/g, digit => String(digit.charCodeAt(0) - 0x17e0))
      .replace(/[^0-9]/g, '').slice(0, 6)
    error.textContent = ''
    input.removeAttribute('aria-invalid')
    paint()
    if (input.value.length === 6 && !submit.disabled) form.requestSubmit(submit)
  }
  input.onclick = event => {
    if (!event.detail) return
    const index = cells.findIndex(cell => event.clientX < cell.getBoundingClientRect().right)
    const start = index < 0 ? input.value.length : Math.min(index, input.value.length)
    input.setSelectionRange(start, start + 1)
    paint()
  }
  input.onfocus = input.onkeyup = input.onselect = paint
  input.oninvalid = event => {
    event.preventDefault()
    error.textContent = labels.incomplete
    input.setAttribute('aria-invalid', 'true')
    input.focus()
  }
  form.onsubmit = async event => {
    event.preventDefault()
    if (submit.disabled) return
    input.readOnly = submit.disabled = true
    submit.textContent = labels.saving
    error.textContent = ''
    try {
      await onSubmit(input.value)
    } catch (failure) {
      error.textContent = labels[failure.status] ?? labels.loadFailed
      input.setAttribute('aria-invalid', 'true')
      input.readOnly = false
      input.focus()
      input.select()
    } finally {
      input.readOnly = submit.disabled = false
      submit.textContent = labels.login
    }
  }
  return update
}
