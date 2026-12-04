import { useState } from 'react'
import './App.css'

const ArrowUpRight = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="M5 15 15 5M6 5h9v9" stroke="currentColor" strokeWidth="1.7" />
  </svg>
)

const ArrowDown = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="M10 3v13m-5-5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const Spark = ({ className = '' }) => (
  <svg aria-hidden="true" className={className} viewBox="0 0 40 40" fill="none">
    <path d="M20 0c1.7 10.1 3.9 16.3 20 20-16.1 3.7-18.3 9.9-20 20C18.3 29.9 16.1 23.7 0 20 16.1 16.3 18.3 10.1 20 0Z" fill="currentColor" />
  </svg>
)

const steps = [
  {
    number: '01',
    title: 'Find your people',
    description: 'Bring together 2–4 curious minds who care about the same problem.',
    tag: 'BUILD YOUR CREW',
  },
  {
    number: '02',
    title: 'Choose a challenge',
    description: 'Get close to a real issue in your community. Start with listening.',
    tag: 'START WITH WHY',
  },
  {
    number: '03',
    title: 'Make it happen',
    description: 'Turn your idea into a practical venture with a plan to grow its impact.',
    tag: 'CREATE FOR GOOD',
  },
]

const faqs = [
  {
    question: 'What is the Hult Prize?',
    answer:
      'The Hult Prize is a global student movement that challenges young people to solve the world’s toughest problems through social entrepreneurship. The BAIUST campus program is a place to start building those solutions together.',
  },
  {
    question: 'Who can register?',
    answer:
      'BAIUST students with an idea and the curiosity to explore it are welcome. You can register a team of 2–4 students; if your team is still coming together, register as a team lead and tell us a little about your idea.',
  },
  {
    question: 'Do we need a finished business idea?',
    answer:
      'Not at all. You can begin with a problem you care about. The program is designed to help you shape, test, and communicate your solution.',
  },
]

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  university: 'BAIUST',
  teamName: '',
  teamSize: '2',
  teamMembers: [{ fullName: '', email: '', phone: '' }],
  idea: '',
}

function App() {
  const [form, setForm] = useState(initialForm)
  const [submission, setSubmission] = useState({ state: 'idle', message: '' })
  const [openFaq, setOpenFaq] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)

  const updateForm = (event) => {
    const { name, value } = event.target
    setForm((current) => {
      if (name !== 'teamSize') return { ...current, [name]: value }

      const additionalMembers = Number(value) - 1
      return {
        ...current,
        teamSize: value,
        teamMembers: Array.from(
          { length: additionalMembers },
          (_, index) => current.teamMembers[index] || { fullName: '', email: '', phone: '' },
        ),
      }
    })
  }

  const updateTeamMember = (index, field, value) => {
    setForm((current) => ({
      ...current,
      teamMembers: current.teamMembers.map((member, memberIndex) =>
        memberIndex === index ? { ...member, [field]: value } : member,
      ),
    }))
  }

  const submitRegistration = async (event) => {
    event.preventDefault()
    setSubmission({ state: 'submitting', message: '' })

    try {
      let successMessage
      if (import.meta.env.PROD) {
        const payload = new URLSearchParams(new FormData(event.currentTarget))
        payload.set('form-name', 'registration')
        const response = await fetch('/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: payload.toString(),
        })

        if (!response.ok) {
          throw new Error('Registration failed. Please try again or contact the organizers.')
        }
        successMessage = 'Thanks! Your registration has been received.'

        try {
          const emailResponse = await fetch('/.netlify/functions/send-registration-emails', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
          })
          if (!emailResponse.ok) {
            successMessage += ' Confirmation emails could not be sent. Please contact the organizers.'
          } else {
            successMessage += ' Confirmation emails have been sent to your team.'
          }
        } catch {
          successMessage += ' Confirmation emails could not be sent. Please contact the organizers.'
        }
      } else {
        const response = await fetch('/api/registrations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.error || 'We could not submit your registration.')
        }
        successMessage = result.warning
          ? `${result.warning} Your registration reference is ${result.registrationId}.`
          : `You're on the list! Your registration reference is ${result.registrationId}.`
        if (result.emailWarning) successMessage += ` ${result.emailWarning}`
      }

      setSubmission({
        state: 'success',
        message: successMessage,
      })
      setForm(initialForm)
    } catch (error) {
      setSubmission({
        state: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'We could not submit your registration. Please try again.',
      })
    }
  }

  const closeMenu = () => setMenuOpen(false)

  return (
    <>
      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="Hult Prize at BAIUST home" onClick={closeMenu}>
          <span className="wordmark-symbol" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="wordmark-type">
            HULT PRIZE <span>AT BAIUST</span>
          </span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>

        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <a href="#movement" onClick={closeMenu}>About Us</a>
          <a href="#journey" onClick={closeMenu}>Your journey</a>
          <a href="#faq" onClick={closeMenu}>FAQs</a>
          <a className="nav-cta" href="#register" onClick={closeMenu}>
            Registration <ArrowUpRight />
          </a>
        </nav>
        <div className="institution-logos">
          <img
            className="hult-logo"
            src="/hult-prize-baiust-logo.jpeg"
            alt="EF Hult Prize BAIUST"
          />
          <img
            className="baiust-crest"
            src="/baiust-crest.png"
            alt="BAIUST crest"
          />
        </div>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">
                <span className="live-dot" /> THE WORLD’S LARGEST STUDENT-LED MOVEMENT
              </p>
              <h1>
                Big ideas.
                <br />
                <span className="headline-accent">Real impact.</span>
                <br />
                <span className="headline-outline">Your move.</span>
              </h1>
              <p className="hero-description">
                The future doesn’t build itself. Bring your people, your boldest ideas, and
                a better kind of ambition. Let’s make something that matters.
              </p>
              <div className="hero-actions">
                <a className="button button-primary" href="#register">
                  Start your journey <ArrowUpRight />
                </a>
                <a className="text-link" href="#movement">
                  Get to know us <ArrowDown />
                </a>
              </div>
              <div className="hero-proof">
                <div className="avatar-stack" aria-hidden="true">
                  <span>R</span><span>N</span><span>A</span><span>+</span>
                </div>
                <p><strong>One campus.</strong> A million ways to make a difference.</p>
              </div>
            </div>

            <div className="hero-art" aria-label="Illustration of an idea taking shape">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit orbit-three" />
              <div className="art-sun"><Spark /></div>
              <div className="art-sun-small"><Spark /></div>
              <div className="art-sticker sticker-top">IDEAS<br />IN MOTION</div>
              <div className="art-sticker sticker-side">BAIUST<br />↗ 2026</div>
              <div className="art-core">
                <div className="core-ring ring-back" />
                <div className="core-ring ring-front" />
                <div className="core-center">
                  <span>MAKE</span>
                  <Spark />
                  <span>IT MATTER</span>
                </div>
              </div>
              <div className="art-note"><span>01</span> THE NEXT BIG THING STARTS HERE</div>
              <div className="art-caption">A little ambition<br />goes a long way.</div>
            </div>
          </div>
          <div className="hero-bottom">
            <span>BAIUST CAMPUS PROGRAM</span>
            <a href="#movement">SCROLL TO EXPLORE <ArrowDown /></a>
            <span>TURNING IDEAS INTO IMPACT SINCE 2009</span>
          </div>
        </section>

        <section className="video-section section-pad" id="video">
          <div className="video-heading">
            <p className="eyebrow"><span className="eyebrow-mark">✳</span> THE HULT PRIZE STORY</p>
            <h2>Watch. Imagine.<br /><span>Make your move.</span></h2>
          </div>
          <div className="video-frame">
            <iframe
              src="https://www.youtube-nocookie.com/embed/1q5wyYNvYJs"
              title="Hult Prize video"
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        </section>

        <section className="ticker" aria-label="Our mission">
          <div className="ticker-track">
            {[0, 1].map((copy) => (
              <div className="ticker-group" key={copy} aria-hidden={copy === 1}>
                <span>GOOD IDEAS CHANGE EVERYTHING</span><Spark />
                <span>THINK BIGGER. DO BETTER.</span><Spark />
                <span>MAKE YOUR MOVE</span><Spark />
              </div>
            ))}
          </div>
        </section>

        <section className="movement-section section-pad" id="movement">
          <div className="section-intro">
            <p className="eyebrow"><span className="eyebrow-mark">✳</span> A MOVEMENT, NOT A MOOD</p>
            <h2>Change is a team sport.<br /><span>Good thing you’re not alone.</span></h2>
          </div>
          <div className="movement-content">
            <p className="movement-lede">
              The Hult Prize turns students into founders, founders into teams, and teams
              into businesses that make the world better.
            </p>
            <div className="movement-detail">
              <p>
                At BAIUST, the first step is simple: pick a problem worth solving. You
                don’t need a perfect pitch or a five-year plan—just the courage to start
                and the curiosity to keep going.
              </p>
              <a className="arrow-link" href="#journey">Here’s how it works <ArrowUpRight /></a>
            </div>
          </div>
          <div className="stat-strip">
            <div className="stat-card stat-dark">
              <span className="stat-number">01<span>.</span></span>
              <span className="stat-label">BIG PROBLEMS<br />WORTH SOLVING</span>
              <Spark />
            </div>
            <div className="stat-card stat-yellow">
              <span className="stat-number">∞</span>
              <span className="stat-label">POSSIBLE WAYS<br />TO MAKE AN IMPACT</span>
              <div className="stat-scribble" aria-hidden="true">↗</div>
            </div>
            <div className="stat-card stat-light">
              <span className="stat-number">100<span>%</span></span>
              <span className="stat-label">ROOM FOR YOUR<br />KIND OF BRILLIANT</span>
              <span className="stat-stamp">YOU<br />BELONG<br />HERE</span>
            </div>
          </div>
        </section>

        <section className="journey-section section-pad" id="journey">
          <div className="journey-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-mark">✳</span> NO SECRET HANDSHAKE REQUIRED</p>
              <h2>Your idea has<br />somewhere to go.</h2>
            </div>
            <p className="journey-aside">Three steps. One big leap.<br />Everything starts with you.</p>
          </div>
          <div className="steps-grid">
            {steps.map((step) => (
              <article className="step-card" key={step.number}>
                <div className="step-topline"><span>{step.number}</span><ArrowUpRight /></div>
                <div className="step-marker" aria-hidden="true"><span>{step.number}</span></div>
                <p className="step-tag">{step.tag}</p>
                <h3>{step.title}</h3>
                <p className="step-description">{step.description}</p>
              </article>
            ))}
          </div>
          <a className="button button-dark" href="#register">I’m ready to start <ArrowUpRight /></a>
        </section>

        <section className="register-section" id="register">
          <div className="register-decoration" aria-hidden="true">
            <Spark className="register-spark spark-a" />
            <Spark className="register-spark spark-b" />
            <div className="register-circle" />
            <div className="register-vertical">YOUR NEXT CHAPTER STARTS HERE</div>
          </div>
          <div className="register-copy">
            <p className="eyebrow"><span className="eyebrow-mark">✳</span> FIRST, WE’D LOVE TO MEET YOU</p>
            <h2>It starts with<br /><span>a hello.</span></h2>
            <p className="register-description">
              Tell us who you are and what you care about. We’ll be in touch with the
              next steps to get your team moving.
            </p>
            <div className="register-note">
              <span className="note-icon"><Spark /></span>
              <p><strong>No idea too early.</strong><br />No ambition too big.</p>
            </div>
          </div>
          <form
            className="registration-form"
            name="registration"
            data-netlify="true"
            netlify-honeypot="bot-field"
            onSubmit={submitRegistration}
          >
            <input type="hidden" name="form-name" value="registration" />
            <input type="hidden" name="bot-field" value="" />
            <div className="form-heading">
              <span>YOUR REGISTRATION</span>
              <span className="form-required">* REQUIRED</span>
            </div>
            <div className="form-row">
              <label>
                Your name <span>*</span>
                <input name="fullName" autoComplete="name" value={form.fullName} onChange={updateForm} placeholder="e.g. Samira Rahman" required maxLength={100} />
              </label>
              <label>
                Email address <span>*</span>
                <input name="email" type="email" autoComplete="email" value={form.email} onChange={updateForm} placeholder="you@university.edu" required maxLength={254} />
              </label>
            </div>
            <div className="form-row">
              <label>
                Phone number
                <input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={updateForm} placeholder="+880 1XXX XXXXXX" maxLength={30} />
              </label>
              <label>
                University <span>*</span>
                <input name="university" value={form.university} onChange={updateForm} required maxLength={120} />
              </label>
            </div>
            <div className="form-row">
              <label>
                Team name <span>*</span>
                <input name="teamName" value={form.teamName} onChange={updateForm} placeholder="Give your crew a name" required maxLength={80} />
              </label>
              <label>
                Team size <span>*</span>
                <select name="teamSize" value={form.teamSize} onChange={updateForm} required>
                  <option value="2">2 people</option>
                  <option value="3">3 people</option>
                  <option value="4">4 people</option>
                </select>
              </label>
            </div>
            <fieldset className="team-members-section">
              <legend>Other team members</legend>
              <p>Enter contact details for the other {form.teamMembers.length} team member{form.teamMembers.length === 1 ? '' : 's'}.</p>
              {form.teamMembers.map((member, index) => (
                <div className="team-member-fields" key={index}>
                  <h3>Team member {index + 2}</h3>
                  <div className="form-row">
                    <label>
                      Full name <span>*</span>
                      <input
                        name={`teamMember${index + 2}Name`}
                        autoComplete="name"
                        value={member.fullName}
                        onChange={(event) => updateTeamMember(index, 'fullName', event.target.value)}
                        required
                        maxLength={100}
                      />
                    </label>
                    <label>
                      Email address <span>*</span>
                      <input
                        name={`teamMember${index + 2}Email`}
                        type="email"
                        autoComplete="email"
                        value={member.email}
                        onChange={(event) => updateTeamMember(index, 'email', event.target.value)}
                        required
                        maxLength={254}
                      />
                    </label>
                  </div>
                  <label>
                    Phone number <span>*</span>
                    <input
                      name={`teamMember${index + 2}Phone`}
                      type="tel"
                      autoComplete="tel"
                      value={member.phone}
                      onChange={(event) => updateTeamMember(index, 'phone', event.target.value)}
                      required
                      maxLength={30}
                    />
                  </label>
                </div>
              ))}
            </fieldset>
            <label className="idea-label">
              What problem do you want to solve? <span>*</span>
              <textarea name="idea" value={form.idea} onChange={updateForm} placeholder="No big pitch needed. Just tell us what matters to you." rows="3" required maxLength={1000} />
            </label>
            <div className="form-submit-row">
              <p>By registering, you agree to be contacted about the BAIUST campus program.</p>
              <button className="button button-primary form-submit" type="submit" disabled={submission.state === 'submitting'}>
                {submission.state === 'submitting' ? 'Sending…' : 'Send my registration'} <ArrowUpRight />
              </button>
            </div>
            {submission.message && (
              <p className={`form-feedback ${submission.state}`} role="status" aria-live="polite">
                {submission.message}
              </p>
            )}
          </form>
        </section>

        <section className="faq-section section-pad" id="faq">
          <div className="faq-intro">
            <p className="eyebrow"><span className="eyebrow-mark">✳</span> FAIR QUESTIONS</p>
            <h2>Good to<br />know.</h2>
            <p>Still wondering if this is for you? We’ve got you.</p>
            <a className="arrow-link" href="#register">Register and ask us <ArrowUpRight /></a>
          </div>
          <div className="faq-list">
            {faqs.map((faq, index) => (
              <article className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.question}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={openFaq === index}
                    onClick={() => setOpenFaq((current) => current === index ? -1 : index)}
                  >
                    <span className="faq-number">0{index + 1}</span>
                    <span>{faq.question}</span>
                    <span className="faq-toggle" aria-hidden="true">{openFaq === index ? '−' : '+'}</span>
                  </button>
                </h3>
                {openFaq === index && <p className="faq-answer">{faq.answer}</p>}
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark footer-wordmark" href="#home">
          <span className="wordmark-symbol" aria-hidden="true"><span /><span /><span /><span /></span>
          <span className="wordmark-type">HULT PRIZE <span>AT BAIUST</span></span>
        </a>
        <p>Big ideas. Real impact. Your move.</p>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Hult Prize at BAIUST</span>
          <a href="#home">BACK TO TOP ↑</a>
          <span>MADE FOR PEOPLE WHO GIVE A DAMN.</span>
        </div>
      </footer>
    </>
  )
}

export default App
