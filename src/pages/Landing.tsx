import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Logo, RelayMark } from '../components/Logo'
import { CheckIcon, ClockIcon, KindIcon, ShareIcon } from '../components/Icons'
import { useCare } from '../lib/care-context'
import { buildHandoff, formatTime } from '../lib/handoff'
import { buildSampleData, DEMO_USER_ID } from '../lib/sample'

export function Landing() {
  const { user } = useCare()
  const preview = useMemo(() => {
    const sample = buildSampleData(new Date())
    const handoff = buildHandoff(sample.entries, DEMO_USER_ID, sample.members[0].last_seen_at)
    return { newEntries: handoff.newEntries.slice(0, 3), openQuestions: handoff.openQuestions.slice(0, 1) }
  }, [])

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="container nav-inner">
          <Logo />
          <nav className="nav-links" aria-label="Main">
            <a href="#how">How it works</a>
            <a href="#who">Who it's for</a>
            <Link to="/demo">Live demo</Link>
          </nav>
          <div className="nav-actions">
            {user ? (
              <Link to="/app" className="btn btn-primary btn-small">
                Open my circles
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-quiet btn-small">
                  Sign in
                </Link>
                <Link to="/signup" className="btn btn-primary btn-small">
                  Start a circle
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-inner">
            <div className="hero-copy">
              <p className="eyebrow">For families sharing hospital care</p>
              <h1>
                When care is shared, <span className="accent">nothing should get lost between shifts.</span>
              </h1>
              <p className="hero-lead">
                Baton Care is one calm notebook for the whole care team — meds given, symptoms, nurse instructions, and the
                questions you keep meaning to ask the doctor. At shift change, the next person sees exactly what's new in
                thirty seconds.
              </p>
              <div className="hero-ctas">
                <Link to="/signup" className="btn btn-primary btn-large">
                  Start a care circle
                </Link>
                <Link to="/demo" className="btn btn-outline btn-large">
                  See a live demo
                </Link>
              </div>
              <ul className="trust-row">
                <li>
                  <CheckIcon size={15} /> Free to use
                </li>
                <li>
                  <CheckIcon size={15} /> Works on any phone
                </li>
                <li>
                  <CheckIcon size={15} /> No app store needed
                </li>
              </ul>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <div className="phone-frame">
                <div className="phone-notch" />
                <div className="phone-screen">
                  <div className="pv-top">
                    <div>
                      <p className="pv-eyebrow">For the next shift</p>
                      <h2 className="pv-title">Pass the baton</h2>
                    </div>
                    <span className="pv-badge">{preview.newEntries.length} new</span>
                  </div>
                  <p className="pv-patient">Appa · Ward 7B · Bed 12</p>
                  <div className="pv-block">
                    <h3>New since your last check-in</h3>
                    <ul>
                      {preview.newEntries.map((e) => (
                        <li key={e.id}>
                          <span className={`mini-kind mini-${e.kind}`}>
                            <KindIcon kind={e.kind} size={13} />
                          </span>
                          <div>
                            <p>{e.title}</p>
                            <small>
                              {formatTime(e.occurred_at)} · {e.author_name}
                            </small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="pv-block">
                    <h3>Still open for the doctor</h3>
                    {preview.openQuestions.map((q) => (
                      <div key={q.id} className="pv-question">
                        <span className="mini-kind mini-question">
                          <KindIcon kind="question" size={13} />
                        </span>
                        <p>{q.title}</p>
                      </div>
                    ))}
                  </div>
                  <div className="pv-button">I've got the baton</div>
                </div>
              </div>
              <div className="float-chip float-chip-one">
                <ClockIcon size={15} /> 7:00 AM · Meds given
              </div>
              <div className="float-chip float-chip-two">
                <RelayMark size={16} /> Handoff in 30 seconds
              </div>
              <div className="hero-blob" />
            </div>
          </div>
        </section>

        <section className="problem-band">
          <div className="container problem-inner">
            <p className="eyebrow eyebrow-light">The hallway handoff</p>
            <blockquote>
              7:04 AM. You have forty-five seconds before the bus. Your brother asks, <em>“Did the doctor come?”</em> You
              scroll back through three days of chat to find out.
            </blockquote>
            <p className="problem-note">
              That's the gap Baton Care closes. Not another chat thread — a shared shift note built for the moment one
              caregiver hands over to the next.
            </p>
          </div>
        </section>

        <section className="section" id="how">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">How it works</p>
              <h2>Three steps at shift change.</h2>
            </div>
            <div className="steps">
              <article className="step-card">
                <span className="step-num">01</span>
                <h3>Start a circle for your person</h3>
                <p>Add their name, hospital and ward. You get a six-character code to share with family — no group chat required.</p>
              </article>
              <article className="step-card">
                <span className="step-num">02</span>
                <h3>Everyone logs what happened</h3>
                <p>Meds given, meals, symptoms, nurse instructions, questions for the doctor. One tap each, from any phone — even with patchy hospital signal.</p>
              </article>
              <article className="step-card">
                <span className="step-num">03</span>
                <h3>Pass the baton</h3>
                <p>At handoff, the next caregiver sees what's new since they left, the open questions, and recent meds. Tap “I've got the baton” and go.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section section-tinted" id="who">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">Built for the people who show up</p>
              <h2>Care is a relay, not a solo shift.</h2>
            </div>
            <div className="who-grid">
              <article className="who-card">
                <h3>Adult siblings taking turns</h3>
                <p>One sleeps at the hospital, one holds down the house. The morning handoff finally has a place to live.</p>
              </article>
              <article className="who-card">
                <h3>Spouses who never leave the room</h3>
                <p>When neighbors or relatives step in for an afternoon, they can read the thread and add to it without a briefing.</p>
              </article>
              <article className="who-card">
                <h3>Family who live far away</h3>
                <p>They can follow the timeline, count the open questions, and ask the doctor in person on Saturday.</p>
              </article>
            </div>
            <div className="who-strip">
              <div>
                <ShareIcon size={18} />
                <span>Invite with a 6-character code. Only people who join see the timeline.</span>
              </div>
              <div>
                <ClockIcon size={18} />
                <span>Offline-friendly: a note typed in the basement is never lost — it syncs when signal returns.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-band">
          <div className="container cta-inner">
            <h2>Your next shift starts calmer.</h2>
            <p>Try the sample circle first, or start one for the person you're caring for.</p>
            <div className="hero-ctas">
              <Link to="/signup" className="btn btn-light btn-large">
                Start a care circle
              </Link>
              <Link to="/demo" className="btn btn-outline-light btn-large">
                Try the sample circle
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="container footer-inner">
          <div>
            <Logo />
            <p className="footer-note">
              Baton Care is a shared notebook for families, not medical advice. In an emergency, call your nurse or local
              emergency number.
            </p>
          </div>
          <div className="footer-meta">
            <p>
              Built for the <strong>AWS Amplify Your Ideas</strong> hackathon · #social-good
            </p>
            <div className="footer-links">
              <Link to="/demo">Demo</Link>
              <Link to="/login">Sign in</Link>
              <Link to="/signup">Create account</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
